// Teste de ponta a ponta no Chrome instalado (playwright-core).
// Pré-requisito: app rodando (npm run dev ou npm start) com o banco de demonstração (npm run seed).
// Rodar: npm run teste:e2e   (URL=http://localhost:3100 por padrão)
// Cria produtos com SKU "E2E-..." e os arquiva no fim; não mexe nos produtos de demonstração além de 1 movimento de teste.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const BASE = process.env.URL || "http://localhost:3100";
const SENHA = "Demo@2026"; // credencial de demonstração (seed)
const b = await chromium.launch({ channel: "chrome" });
const resultados = [], problemas = [];
const sufixo = Date.now().toString(36).toUpperCase().slice(-5);

async function contexto(largura = 1366) {
  const ctx = await b.newContext({ viewport: { width: largura, height: largura < 700 ? 844 : 900 }, locale: "pt-BR" });
  const p = await ctx.newPage();
  p.on("console", (m) => m.type() === "error" && problemas.push(`${p.url()} ${m.text().slice(0, 200)}`));
  p.on("pageerror", (e) => problemas.push(`${p.url()} ${e.message.slice(0, 200)}`));
  p.on("dialog", (d) => d.accept());
  return p;
}
async function entrar(p, email) {
  await p.goto(BASE + "/login");
  await p.fill("#email", email); await p.fill("#senha", SENHA);
  await Promise.all([p.waitForURL(BASE + "/"), p.click("button:has-text('Entrar')")]);
}
async function caso(nome, fn) {
  const t0 = Date.now();
  try { await fn(); resultados.push(["✔", nome, Date.now() - t0]); }
  catch (e) { resultados.push(["✘", `${nome} — ${e.message.split("\n")[0]}`, Date.now() - t0]); }
}
const kpi = async (p, rotulo) => (await p.locator(`section[aria-label=Indicadores] div:has(> p:text-is("${rotulo}")) > p`).nth(1).innerText()).trim();

const p = await contexto();

await caso("rota protegida sem login -> /login", async () => {
  await p.goto(BASE + "/produtos");
  assert.equal(new URL(p.url()).pathname, "/login");
});

await caso("senha errada -> mensagem, sem entrar", async () => {
  await p.fill("#email", "admin@demo.local"); await p.fill("#senha", "errada");
  await p.click("button:has-text('Entrar')");
  await p.getByRole("alert").filter({ hasText: "incorretos" }).waitFor();
  assert.equal(new URL(p.url()).pathname, "/login");
});

await caso("login da gestora -> painel com indicadores e gráficos", async () => {
  await entrar(p, "admin@demo.local");
  assert.match(await kpi(p, "Faturamento"), /^R\$ [\d,]+ mil$/);
  assert.ok(await p.locator("svg[role=img]").count() === 1);
  assert.equal(await p.locator("svg[role=img] path").count() > 20, true, "barras do gráfico diário");
});

await caso("filtros: 7 dias e categoria mudam os números e ficam na URL", async () => {
  const fat30 = await kpi(p, "Faturamento");
  await Promise.all([p.waitForURL(/dias=7/), p.click("a:has-text('7 dias')")]);
  const fat7 = await kpi(p, "Faturamento");
  assert.notEqual(fat7, fat30);
  await Promise.all([p.waitForURL(/categoria=/), p.selectOption("#filtro-categoria", { label: "Limpeza" })]);
  assert.notEqual(await kpi(p, "Faturamento"), fat7);
  assert.equal(await p.locator("figure:has-text('por categoria') li").count(), 1, "só a categoria filtrada");
});

await caso("gráfico: dica ao passar o mouse e alternância para tabela", async () => {
  await p.goto(BASE + "/?dias=30");
  const box = await p.locator("svg[role=img]").boundingBox();
  await p.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5);
  await p.locator("figure div.absolute:has-text('R$')").waitFor();
  await p.click("button:has-text('Ver tabela')");
  assert.equal(await p.locator("figure table tbody tr").count(), 30);
});

const sku = `E2E-${sufixo}`;
let idProduto;
await caso("cadastro: validação por campo e criação", async () => {
  await p.goto(BASE + "/produtos/novo");
  await p.click("button:has-text('Salvar produto')");
  await p.locator(".erro-campo").first().waitFor();
  assert.ok(await p.locator(".erro-campo").count() >= 4);
  await p.fill("#nome", "Produto de teste E2E"); await p.fill("#sku", sku);
  await p.selectOption("#categoria_id", { label: "Cafés" });
  await p.fill("#custo", "10,00"); await p.fill("#preco", "8,00"); await p.fill("#estoque_minimo", "3");
  await p.click("button:has-text('Salvar produto')");
  await p.locator("#preco-erro").filter({ hasText: "abaixo do custo" }).waitFor();
  await p.fill("#preco", "15,90");
  await Promise.all([p.waitForURL(/\/produtos\/\d+\?salvo=1/), p.click("button:has-text('Salvar produto')")]);
  idProduto = Number(new URL(p.url()).pathname.split("/").pop());
  await p.getByText("Produto salvo.").waitFor();
});

await caso("SKU duplicado é recusado com mensagem", async () => {
  await p.goto(BASE + "/produtos/novo");
  await p.fill("#nome", "Duplicado"); await p.fill("#sku", sku);
  await p.selectOption("#categoria_id", { index: 1 });
  await p.fill("#custo", "1"); await p.fill("#preco", "2");
  await p.click("button:has-text('Salvar produto')");
  await p.getByRole("alert").filter({ hasText: "SKU" }).waitFor();
});

await caso("movimentos: entrada, saída acima do estoque recusada, ajuste exige motivo", async () => {
  await p.goto(`${BASE}/produtos/${idProduto}`);
  await p.click("label:has-text('Entrada')"); await p.fill("#quantidade", "5");
  await p.click("button:has-text('Registrar movimentação')");
  await p.getByRole("status").filter({ hasText: "Estoque atual: 5" }).waitFor();
  await p.click("label:has-text('Saída')"); await p.fill("#quantidade", "9");
  await p.click("button:has-text('Registrar movimentação')");
  await p.getByRole("alert").filter({ hasText: "insuficiente" }).waitFor();
  await p.click("label:has-text('Ajuste')"); await p.fill("#quantidade", "-1");
  await p.click("button:has-text('Registrar movimentação')");
  await p.locator(".erro-campo").filter({ hasText: "motivo" }).waitFor();
  await p.reload();
  assert.match(await p.locator("dl dd").first().innerText(), /^5/);
});

await caso("editar produto", async () => {
  await p.fill("#nome", "Produto de teste E2E editado");
  await Promise.all([p.waitForURL(/salvo=1/), p.click("button:has-text('Salvar produto')")]);
  await p.getByRole("heading", { name: "Produto de teste E2E editado" }).waitFor();
});

await caso("busca e filtro na lista de produtos", async () => {
  await p.goto(`${BASE}/produtos?q=${sku}`);
  assert.equal(await p.locator("tbody tr").count(), 1);
  await p.goto(`${BASE}/produtos?situacao=zerado`);
  for (const t of await p.locator("tbody td:last-child").allInnerTexts()) assert.match(t, /Zerado/);
});

await caso("arquivar produto com histórico (some da lista, aparece em arquivados)", async () => {
  await p.goto(`${BASE}/produtos/${idProduto}`);
  await Promise.all([p.waitForURL(/aviso=arquivado/), p.click("button:has-text('Arquivar produto')")]);
  await p.goto(`${BASE}/produtos?q=${sku}`);
  assert.equal(await p.locator("tbody tr td[colspan]").count(), 1);
  await p.goto(`${BASE}/produtos?q=${sku}&arquivados=1`);
  await p.getByText("arquivado", { exact: false }).first().waitFor();
});

await caso("sair encerra a sessão", async () => {
  await p.goto(BASE + "/");
  await Promise.all([p.waitForURL(/\/login/), p.locator("aside button:has-text('Sair')").click()]);
  await p.goto(BASE + "/");
  assert.equal(new URL(p.url()).pathname, "/login");
});

const op = await contexto();
await caso("operador: não cadastra nem edita (tela e servidor)", async () => {
  await entrar(op, "operador@demo.local");
  await op.goto(BASE + "/produtos");
  assert.equal(await op.locator("a:has-text('Novo produto')").count(), 0);
  await op.goto(BASE + "/produtos/1");
  assert.equal(await op.locator("button:has-text('Salvar produto')").count(), 0);
  assert.equal(await op.locator("#nome").isDisabled(), true);
  assert.equal(await op.locator("button:has-text('Arquivar')").count(), 0);
  await op.goto(BASE + "/produtos/novo");
  await op.getByText("Só a gestão pode cadastrar").waitFor();
});

await caso("operador: servidor recusa edição forçada pelo navegador", async () => {
  await op.goto(BASE + "/produtos/1");
  const nomeAntes = await op.locator("h1").innerText();
  // Simula alguém reativando os campos no DevTools e enviando o formulário mesmo assim.
  await op.evaluate(() => {
    const f = document.querySelector("form:has(#nome)");
    f.querySelectorAll("[disabled]").forEach((el) => el.removeAttribute("disabled"));
    f.querySelector("#nome").value = "INVADIDO";
    f.requestSubmit();
  });
  await op.getByRole("alert").filter({ hasText: "Sem permissão" }).waitFor();
  await op.goto(BASE + "/produtos/1");
  assert.equal(await op.locator("h1").innerText(), nomeAntes);
});

await caso("operador: registra saída normalmente", async () => {
  await op.goto(BASE + "/movimentacoes");
  const opcao = await op.locator("#produto_id option").nth(1).getAttribute("value");
  await op.selectOption("#produto_id", opcao);
  await op.click("label:has-text('Saída')"); await op.fill("#quantidade", "1"); await op.fill("#observacao", "Teste E2E");
  await op.click("button:has-text('Registrar movimentação')");
  await op.getByRole("status").filter({ hasText: "Saída registrada" }).waitFor();
});

const cel = await contexto(390);
await caso("celular (390 px): sem rolagem lateral no painel e na lista", async () => {
  await entrar(cel, "admin@demo.local");
  for (const rota of ["/", "/produtos", "/movimentacoes"]) {
    await cel.goto(BASE + rota);
    const larg = await cel.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(larg <= 392, `${rota}: largura ${larg}px`);
  }
});

await caso("sem erros no console", async () => { assert.equal(problemas.length, 0, problemas.join(" | ")); });

await b.close();
for (const [s, n, ms] of resultados) console.log(`${s} ${n} (${(ms / 1000).toFixed(1)} s)`);
console.log(`\n${resultados.filter((r) => r[0] === "✔").length}/${resultados.length} casos passaram`);
process.exit(resultados.some((r) => r[0] === "✘") ? 1 : 0);
