// Gera as capturas de tela do README (Chrome instalado + playwright-core). App precisa estar rodando.
// Rodar: node scripts/capturas.mjs
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.env.URL || "http://localhost:3100";
const PASTA = "docs/capturas";
mkdirSync(PASTA, { recursive: true });
const b = await chromium.launch({ channel: "chrome" });

async function sessao(largura, altura, email = "admin@demo.local", fotoLogin = false) {
  const ctx = await b.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 2, locale: "pt-BR" });
  const p = await ctx.newPage();
  await p.goto(BASE + "/login");
  if (fotoLogin) await p.screenshot({ path: `${PASTA}/00-login.jpg`, quality: 82, type: "jpeg", caret: "initial" });
  await p.fill("#email", email); await p.fill("#senha", "Demo@2026");
  await Promise.all([p.waitForURL(BASE + "/"), p.click("button:has-text('Entrar')")]);
  return p;
}
// Na captura de página inteira, a barra lateral fixa (altura da tela) ficaria cortada: estica só para a foto.
const foto = async (p, nome, cheia = true) => (cheia && await p.addStyleTag({ content: "aside{position:static!important;height:auto!important}" }), p.screenshot({ path: `${PASTA}/${nome}.jpg`, fullPage: cheia, quality: 82, type: "jpeg", caret: "initial" }));

const d = await sessao(1440, 900, "admin@demo.local", true);
await foto(d, "01-painel-30-dias");
await d.goto(BASE + "/?dias=90&categoria=1");
await foto(d, "02-painel-90-dias-cafes", false);
await d.goto(BASE + "/produtos?situacao=baixo");
await foto(d, "03-produtos-repor");
await d.goto(BASE + "/produtos/1");
await d.click("label:has-text('Saída')"); await d.fill("#quantidade", "999");
await d.click("button:has-text('Registrar movimentação')");
await d.getByRole("alert").waitFor();
await foto(d, "04-produto-estoque-insuficiente", false);
await d.goto(BASE + "/movimentacoes");
await foto(d, "05-movimentacoes", false);

const m = await sessao(390, 844);
await foto(m, "06-celular-painel");
await b.close();
console.log("Capturas em", PASTA);
