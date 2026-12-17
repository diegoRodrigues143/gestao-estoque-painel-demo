// Consultas e regras de negócio. Tudo que altera estoque passa por transação.
import { db, transacao } from "./db.ts";
import { efeitoNoEstoque, type MovimentoEntrada, type ProdutoEntrada } from "./validacao.ts";

/** Erro de regra de negócio: a mensagem pode ir para a tela. */
export class ErroNegocio extends Error {}

export type Categoria = { id: number; nome: string };
export type Produto = {
  id: number; sku: string; nome: string; categoria_id: number; categoria: string; unidade: string;
  custo_centavos: number; preco_centavos: number; estoque_minimo: number; estoque: number; ativo: number;
};
export type Movimento = {
  id: number; data: string; tipo: "entrada" | "saida" | "ajuste"; quantidade: number; valor_unit_centavos: number;
  observacao: string | null; produto_id: number; produto: string; sku: string; usuario: string | null;
};

const linhas = <T,>(r: unknown[]) => r.map((x) => ({ ...(x as object) })) as T[];

/** Data local "AAAA-MM-DD HH:MM:SS" (o banco guarda em horário local do negócio). */
export function agoraLocal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
export function diaLocal(d = new Date()) { return agoraLocal(d).slice(0, 10); }

export function categorias(): Categoria[] {
  return linhas<Categoria>(db().prepare("SELECT id, nome FROM categorias ORDER BY nome").all());
}

export type FiltroProdutos = { busca?: string; categoria_id?: number; situacao?: "todos" | "baixo" | "zerado"; incluirArquivados?: boolean };

export function listarProdutos(f: FiltroProdutos = {}): Produto[] {
  const cond: string[] = [], args: (string | number)[] = [];
  if (!f.incluirArquivados) cond.push("p.ativo = 1");
  if (f.busca) { cond.push("(p.nome LIKE ? OR p.sku LIKE ?)"); args.push(`%${f.busca}%`, `%${f.busca}%`); }
  if (f.categoria_id) { cond.push("p.categoria_id = ?"); args.push(f.categoria_id); }
  if (f.situacao === "baixo") cond.push("p.estoque <= p.estoque_minimo");
  if (f.situacao === "zerado") cond.push("p.estoque = 0");
  const sql = `SELECT p.*, c.nome AS categoria FROM produtos p JOIN categorias c ON c.id = p.categoria_id
    ${cond.length ? "WHERE " + cond.join(" AND ") : ""} ORDER BY p.nome`;
  return linhas<Produto>(db().prepare(sql).all(...args));
}

export function obterProduto(id: number): Produto | null {
  const r = db().prepare("SELECT p.*, c.nome AS categoria FROM produtos p JOIN categorias c ON c.id = p.categoria_id WHERE p.id = ?").get(id);
  return r ? ({ ...r } as Produto) : null;
}

function traduzirErro(e: unknown): never {
  const m = String((e as Error)?.message || e);
  if (m.includes("UNIQUE") && m.includes("sku")) throw new ErroNegocio("Já existe um produto com este SKU.");
  if (m.includes("FOREIGN KEY")) throw new ErroNegocio("Categoria inexistente.");
  throw e;
}

export function criarProduto(d: ProdutoEntrada): number {
  try {
    const r = db().prepare(`INSERT INTO produtos (sku, nome, categoria_id, unidade, custo_centavos, preco_centavos, estoque_minimo)
      VALUES (:sku, :nome, :categoria_id, :unidade, :custo_centavos, :preco_centavos, :estoque_minimo)`).run(d);
    return Number(r.lastInsertRowid);
  } catch (e) { traduzirErro(e); }
}

export function atualizarProduto(id: number, d: ProdutoEntrada) {
  try {
    const r = db().prepare(`UPDATE produtos SET sku=:sku, nome=:nome, categoria_id=:categoria_id, unidade=:unidade,
      custo_centavos=:custo_centavos, preco_centavos=:preco_centavos, estoque_minimo=:estoque_minimo WHERE id=:id`).run({ ...d, id });
    if (!r.changes) throw new ErroNegocio("Produto não encontrado.");
  } catch (e) { if (e instanceof ErroNegocio) throw e; traduzirErro(e); }
}

/** Sem histórico: apaga. Com histórico: arquiva (o histórico e os relatórios continuam corretos). */
export function excluirProduto(id: number): "excluido" | "arquivado" {
  return transacao(() => {
    const p = obterProduto(id);
    if (!p) throw new ErroNegocio("Produto não encontrado.");
    const n = (db().prepare("SELECT COUNT(*) AS n FROM movimentacoes WHERE produto_id = ?").get(id) as { n: number }).n;
    if (n === 0) { db().prepare("DELETE FROM produtos WHERE id = ?").run(id); return "excluido"; }
    db().prepare("UPDATE produtos SET ativo = 0 WHERE id = ?").run(id);
    return "arquivado";
  });
}

export function reativarProduto(id: number) {
  db().prepare("UPDATE produtos SET ativo = 1 WHERE id = ?").run(id);
}

export function registrarMovimento(m: MovimentoEntrada, usuario_id: number | null, data = agoraLocal()): { estoque: number } {
  return transacao(() => {
    const p = obterProduto(m.produto_id);
    if (!p) throw new ErroNegocio("Produto não encontrado.");
    if (!p.ativo) throw new ErroNegocio("Produto arquivado: reative antes de movimentar.");
    const novo = p.estoque + efeitoNoEstoque(m.tipo, m.quantidade);
    if (novo < 0) throw new ErroNegocio(`Estoque insuficiente: há ${p.estoque} ${p.unidade} de ${p.nome}.`);
    const valor = m.tipo === "saida" ? p.preco_centavos : p.custo_centavos;
    db().prepare(`INSERT INTO movimentacoes (produto_id, tipo, quantidade, valor_unit_centavos, observacao, usuario_id, data)
      VALUES (?, ?, ?, ?, ?, ?, ?)`).run(p.id, m.tipo, m.quantidade, valor, m.observacao || null, usuario_id, data);
    db().prepare("UPDATE produtos SET estoque = ? WHERE id = ?").run(novo, p.id);
    return { estoque: novo };
  });
}

export function listarMovimentos(f: { produto_id?: number; tipo?: string; limite?: number } = {}): Movimento[] {
  const cond: string[] = [], args: (string | number)[] = [];
  if (f.produto_id) { cond.push("m.produto_id = ?"); args.push(f.produto_id); }
  if (f.tipo && ["entrada", "saida", "ajuste"].includes(f.tipo)) { cond.push("m.tipo = ?"); args.push(f.tipo); }
  args.push(Math.min(f.limite || 100, 500));
  return linhas<Movimento>(db().prepare(`SELECT m.*, p.nome AS produto, p.sku, u.nome AS usuario FROM movimentacoes m
    JOIN produtos p ON p.id = m.produto_id LEFT JOIN usuarios u ON u.id = m.usuario_id
    ${cond.length ? "WHERE " + cond.join(" AND ") : ""} ORDER BY m.data DESC, m.id DESC LIMIT ?`).all(...args));
}

// ------------------------------------------------------------------ painel

export type Painel = {
  periodo: { dias: number; inicio: string; fim: string };
  kpis: {
    valorEstoque: number; faturamento: number; faturamentoAnterior: number | null; margem: number;
    itensVendidos: number; abaixoMinimo: number; zerados: number;
  };
  serie: { dia: string; faturamento: number }[];
  porCategoria: { categoria: string; faturamento: number }[];
  maisVendidos: { produto: string; quantidade: number; faturamento: number }[];
  criticos: { id: number; nome: string; sku: string; estoque: number; minimo: number; unidade: string; coberturaDias: number | null }[];
};

export function painel(dias: number, categoria_id?: number, hoje = new Date()): Painel {
  const d = db();
  const inicio = new Date(hoje); inicio.setDate(inicio.getDate() - (dias - 1));
  const inicioAnt = new Date(inicio); inicioAnt.setDate(inicioAnt.getDate() - dias);
  const ini = diaLocal(inicio), fim = diaLocal(hoje), iniAnt = diaLocal(inicioAnt);
  const cat = categoria_id ? " AND p.categoria_id = " + Number(categoria_id) : "";

  const somaSaidas = (de: string, ate: string) => d.prepare(`SELECT COALESCE(SUM(m.quantidade * m.valor_unit_centavos),0) AS fat,
      COALESCE(SUM(m.quantidade * (m.valor_unit_centavos - p.custo_centavos)),0) AS margem, COALESCE(SUM(m.quantidade),0) AS qtd
      FROM movimentacoes m JOIN produtos p ON p.id = m.produto_id
      WHERE m.tipo = 'saida' AND substr(m.data,1,10) BETWEEN ? AND ?${cat}`).get(de, ate) as { fat: number; margem: number; qtd: number };

  const atual = somaSaidas(ini, fim);
  const fimAnt = new Date(inicio); fimAnt.setDate(fimAnt.getDate() - 1);
  const anterior = somaSaidas(iniAnt, diaLocal(fimAnt));
  // Só compara se o histórico cobre o período anterior inteiro (senão a variação engana: ex. +247%).
  const primeiro = (db().prepare("SELECT MIN(substr(data, 1, 10)) d FROM movimentacoes").get() as { d: string | null }).d;
  const comparavel = primeiro !== null && primeiro <= iniAnt;
  const est = d.prepare(`SELECT COALESCE(SUM(p.estoque * p.custo_centavos),0) AS valor,
      SUM(CASE WHEN p.estoque <= p.estoque_minimo THEN 1 ELSE 0 END) AS baixo,
      SUM(CASE WHEN p.estoque = 0 THEN 1 ELSE 0 END) AS zerados FROM produtos p WHERE p.ativo = 1${cat}`).get() as
      { valor: number; baixo: number | null; zerados: number | null };

  const porDia = new Map((d.prepare(`SELECT substr(m.data,1,10) AS dia, SUM(m.quantidade * m.valor_unit_centavos) AS fat
      FROM movimentacoes m JOIN produtos p ON p.id = m.produto_id
      WHERE m.tipo = 'saida' AND substr(m.data,1,10) BETWEEN ? AND ?${cat} GROUP BY dia`).all(ini, fim) as { dia: string; fat: number }[])
      .map((r) => [r.dia, r.fat]));
  const serie: Painel["serie"] = [];
  for (let i = 0; i < dias; i++) {
    const x = new Date(inicio); x.setDate(x.getDate() + i);
    const k = diaLocal(x);
    serie.push({ dia: k, faturamento: porDia.get(k) || 0 });
  }

  const porCategoria = linhas<Painel["porCategoria"][number]>(d.prepare(`SELECT c.nome AS categoria, SUM(m.quantidade * m.valor_unit_centavos) AS faturamento
      FROM movimentacoes m JOIN produtos p ON p.id = m.produto_id JOIN categorias c ON c.id = p.categoria_id
      WHERE m.tipo = 'saida' AND substr(m.data,1,10) BETWEEN ? AND ?${cat} GROUP BY c.id ORDER BY faturamento DESC`).all(ini, fim));

  const maisVendidos = linhas<Painel["maisVendidos"][number]>(d.prepare(`SELECT p.nome AS produto, SUM(m.quantidade) AS quantidade,
      SUM(m.quantidade * m.valor_unit_centavos) AS faturamento FROM movimentacoes m JOIN produtos p ON p.id = m.produto_id
      WHERE m.tipo = 'saida' AND substr(m.data,1,10) BETWEEN ? AND ?${cat} GROUP BY p.id ORDER BY faturamento DESC LIMIT 5`).all(ini, fim));

  // Cobertura = estoque / média diária de saída dos últimos 30 dias.
  const ini30 = new Date(hoje); ini30.setDate(ini30.getDate() - 29);
  const criticos = (d.prepare(`SELECT p.id, p.nome, p.sku, p.estoque, p.estoque_minimo AS minimo, p.unidade,
      (SELECT COALESCE(SUM(m.quantidade),0) FROM movimentacoes m WHERE m.produto_id = p.id AND m.tipo='saida'
        AND substr(m.data,1,10) BETWEEN ? AND ?) AS saida30
      FROM produtos p WHERE p.ativo = 1 AND p.estoque <= p.estoque_minimo${cat}
      ORDER BY (CAST(p.estoque AS REAL) / MAX(p.estoque_minimo,1)) ASC LIMIT 8`).all(diaLocal(ini30), fim) as
      (Omit<Painel["criticos"][number], "coberturaDias"> & { saida30: number })[])
      .map(({ saida30, ...r }) => ({ ...r, coberturaDias: saida30 > 0 ? Math.floor(r.estoque / (saida30 / 30)) : null }));

  return {
    periodo: { dias, inicio: ini, fim },
    kpis: {
      valorEstoque: est.valor, faturamento: atual.fat, faturamentoAnterior: comparavel ? anterior.fat : null, margem: atual.margem,
      itensVendidos: atual.qtd, abaixoMinimo: est.baixo || 0, zerados: est.zerados || 0,
    },
    serie, porCategoria, maisVendidos, criticos,
  };
}
