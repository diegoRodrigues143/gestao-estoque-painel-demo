// Testes das regras de negócio e da autenticação, num banco temporário.
// Rodar: npm run teste
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const pasta = mkdtempSync(join(tmpdir(), "estoque-teste-"));
process.env.DB_PATH = join(pasta, "t.db");

const { db, fecharBanco } = await import("../../src/lib/db.ts");
const auth = await import("../../src/lib/auth.ts");
const dados = await import("../../src/lib/dados.ts");
const v = await import("../../src/lib/validacao.ts");

let cat, prod;
before(() => {
  auth.criarUsuario("Teste", "teste@demo.local", "Senha@123", "admin");
  cat = Number(db().prepare("INSERT INTO categorias (nome) VALUES ('Cafés')").run().lastInsertRowid);
});
after(() => { fecharBanco(); rmSync(pasta, { recursive: true, force: true }); });

test("dinheiro: converte formatos brasileiros e rejeita lixo", () => {
  assert.equal(v.reaisParaCentavos("12,50"), 1250);
  assert.equal(v.reaisParaCentavos("1.234,56"), 123456);
  assert.equal(v.reaisParaCentavos("R$ 9,9"), 990);
  assert.equal(v.reaisParaCentavos("19.90"), 1990);
  assert.equal(v.reaisParaCentavos("abc"), null);
  assert.equal(v.reaisParaCentavos("-3"), null);
  assert.equal(v.reaisParaCentavos("1,234"), null);
});

test("validação de produto: campos obrigatórios e preço abaixo do custo", () => {
  const r = v.validarProduto({ sku: "a", nome: "x", categoria_id: "", custo: "10", preco: "5", estoque_minimo: "-1" });
  assert.deepEqual(Object.keys(r.erros).sort(), ["categoria_id", "estoque_minimo", "nome", "preco", "sku"]);
  const ok = v.validarProduto({ sku: "caf-100", nome: "Café teste", categoria_id: String(cat), unidade: "pct", custo: "10,00", preco: "15,00", estoque_minimo: "5" });
  assert.equal(ok.dados.sku, "CAF-100");
  assert.equal(ok.dados.preco_centavos, 1500);
});

test("validação de movimento: ajuste exige motivo; entrada/saída exigem positivo", () => {
  assert.ok(v.validarMovimento({ produto_id: "1", tipo: "ajuste", quantidade: "-2", observacao: "" }).erros.observacao);
  assert.ok(v.validarMovimento({ produto_id: "1", tipo: "saida", quantidade: "-2" }).erros.quantidade);
  assert.ok(v.validarMovimento({ produto_id: "1", tipo: "saida", quantidade: "1.5" }).erros.quantidade);
  assert.ok(v.validarMovimento({ produto_id: "1", tipo: "ajuste", quantidade: "-2", observacao: "Perda por validade" }).dados);
});

test("CRUD: cria, impede SKU duplicado, atualiza", () => {
  const base = { sku: "CAF-100", nome: "Café teste", categoria_id: cat, unidade: "pct", custo_centavos: 1000, preco_centavos: 1500, estoque_minimo: 5 };
  prod = dados.criarProduto(base);
  assert.throws(() => dados.criarProduto(base), /mesmo SKU|este SKU/);
  dados.atualizarProduto(prod, { ...base, nome: "Café teste 2" });
  assert.equal(dados.obterProduto(prod).nome, "Café teste 2");
  assert.throws(() => dados.atualizarProduto(9999, base), /não encontrado/);
});

test("movimentos: estoque nunca fica negativo e a falha não grava nada", () => {
  assert.equal(dados.registrarMovimento({ produto_id: prod, tipo: "entrada", quantidade: 10, observacao: "" }, 1).estoque, 10);
  assert.equal(dados.registrarMovimento({ produto_id: prod, tipo: "saida", quantidade: 4, observacao: "" }, 1).estoque, 6);
  const antes = db().prepare("SELECT COUNT(*) n FROM movimentacoes").get().n;
  assert.throws(() => dados.registrarMovimento({ produto_id: prod, tipo: "saida", quantidade: 7, observacao: "" }, 1), /insuficiente/);
  assert.equal(db().prepare("SELECT COUNT(*) n FROM movimentacoes").get().n, antes);
  assert.equal(dados.obterProduto(prod).estoque, 6);
  assert.equal(dados.registrarMovimento({ produto_id: prod, tipo: "ajuste", quantidade: -1, observacao: "Contagem" }, 1).estoque, 5);
  // A saída grava o preço de venda; a entrada, o custo.
  const [ultSaida] = dados.listarMovimentos({ produto_id: prod, tipo: "saida" });
  assert.equal(ultSaida.valor_unit_centavos, 1500);
});

test("excluir: com histórico arquiva (e bloqueia movimento); sem histórico apaga", () => {
  assert.equal(dados.excluirProduto(prod), "arquivado");
  assert.equal(dados.listarProdutos().some((p) => p.id === prod), false);
  assert.equal(dados.listarProdutos({ incluirArquivados: true }).some((p) => p.id === prod), true);
  assert.throws(() => dados.registrarMovimento({ produto_id: prod, tipo: "entrada", quantidade: 1, observacao: "" }, 1), /arquivado/);
  dados.reativarProduto(prod);
  const novo = dados.criarProduto({ sku: "CAF-200", nome: "Sem histórico", categoria_id: cat, unidade: "un", custo_centavos: 100, preco_centavos: 200, estoque_minimo: 0 });
  assert.equal(dados.excluirProduto(novo), "excluido");
  assert.equal(dados.obterProduto(novo), null);
});

test("painel: soma, margem, série com todos os dias e filtro de categoria", () => {
  const p = dados.painel(7, undefined);
  assert.equal(p.serie.length, 7);
  assert.equal(p.kpis.faturamento, 4 * 1500);
  assert.equal(p.kpis.margem, 4 * 500);
  assert.equal(p.kpis.itensVendidos, 4);
  assert.equal(p.kpis.valorEstoque, 5 * 1000);
  assert.equal(p.kpis.abaixoMinimo, 1); // 5 <= mínimo 5
  assert.equal(p.serie.reduce((s, x) => s + x.faturamento, 0), p.kpis.faturamento);
  assert.equal(dados.painel(7, 9999).kpis.faturamento, 0);
  // Histórico só de hoje: não existe período anterior completo, então não há comparação (evita "+247%").
  assert.equal(p.kpis.faturamentoAnterior, null);
});

test("login: senha com hash, sessão válida, senha errada e bloqueio após 5 falhas", () => {
  const guardado = db().prepare("SELECT senha_hash FROM usuarios WHERE email = 'teste@demo.local'").get().senha_hash;
  assert.match(guardado, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.doesNotMatch(guardado, /Senha@123/);
  const r = auth.autenticar("TESTE@demo.local ", "Senha@123");
  assert.equal(r.ok, true);
  assert.equal(auth.usuarioDaSessao(r.token).email, "teste@demo.local");
  assert.equal(auth.usuarioDaSessao("token-falso"), null);
  // O banco guarda só o hash do token.
  assert.equal(db().prepare("SELECT COUNT(*) n FROM sessoes WHERE token_hash = ?").get(r.token).n, 0);
  auth.encerrarSessao(r.token);
  assert.equal(auth.usuarioDaSessao(r.token), null);
  for (let i = 0; i < 5; i++) assert.deepEqual(auth.autenticar("teste@demo.local", "errada"), { ok: false, motivo: "invalido" });
  assert.deepEqual(auth.autenticar("teste@demo.local", "Senha@123"), { ok: false, motivo: "bloqueado" });
});
