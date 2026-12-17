// Cria o banco de demonstração com dados FICTÍCIOS ("Empório Serra Azul", empresa inventada).
// Uso: npm run seed   (apaga e recria dados/estoque.db). Os dados em si ficam em src/lib/demo.ts.
import { rmSync } from "node:fs";
import { caminhoBanco, fecharBanco } from "../src/lib/db.ts";
import { popularDemo } from "../src/lib/demo.ts";

const arq = caminhoBanco();
fecharBanco();
for (const s of ["", "-wal", "-shm"]) rmSync(arq + s, { force: true });
const r = popularDemo();
console.log(`Banco: ${arq}\nProdutos: ${r.produtos} · movimentações: ${r.movimentacoes} · abaixo do mínimo: ${r.abaixoDoMinimo}`);
fecharBanco();
