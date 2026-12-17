// Dados FICTÍCIOS de demonstração ("Empório Serra Azul", empresa inventada).
// Usado pelo `npm run seed` e, na versão online (Vercel), para recriar o banco temporário a cada início.
// As movimentações passam pelas mesmas regras do sistema (registrarMovimento), então o estoque final é coerente.
import { db } from "./db.ts";
import { criarUsuario } from "./auth.ts";
import { criarProduto, registrarMovimento, agoraLocal } from "./dados.ts";

export function popularDemo(): { produtos: number; movimentacoes: number; abaixoDoMinimo: number } {
  // Gerador determinístico: a demo sempre fica igual.
  let semente = 20261216;
  const aleat = () => ((semente = (semente * 1664525 + 1013904223) % 4294967296) / 4294967296);

  // Credenciais de DEMONSTRAÇÃO (documentadas no README; não são senhas de ninguém).
  criarUsuario("Ana Gestora (demo)", "admin@demo.local", "Demo@2026", "admin");
  criarUsuario("Caio Operador (demo)", "operador@demo.local", "Demo@2026", "operador");

  const CATEGORIAS = ["Cafés", "Grãos e cereais", "Laticínios", "Bebidas", "Limpeza", "Embalagens"];
  for (const c of CATEGORIAS) db().prepare("INSERT INTO categorias (nome) VALUES (?)").run(c);
  const cat = Object.fromEntries((db().prepare("SELECT id, nome FROM categorias").all() as { id: number; nome: string }[]).map((r) => [r.nome, r.id]));

  // [sku, nome, categoria, unidade, custo, preço, mínimo, vendas/dia]
  const P: [string, string, string, string, number, number, number, number][] = [
    ["CAF-001", "Café especial torra média 500 g", "Cafés", "pct", 28.9, 46.9, 20, 6],
    ["CAF-002", "Café em grãos 1 kg", "Cafés", "pct", 49.5, 79.9, 12, 3],
    ["CAF-003", "Café moído tradicional 250 g", "Cafés", "pct", 9.8, 16.5, 40, 12],
    ["CAF-004", "Cápsulas de café (10 un)", "Cafés", "cx", 14.2, 24.9, 25, 5],
    ["CAF-005", "Café descafeinado 250 g", "Cafés", "pct", 15.4, 26.9, 8, 1.2],
    ["CAF-006", "Filtro de papel nº 103", "Cafés", "cx", 4.1, 7.9, 30, 4],
    ["GRA-001", "Arroz agulhinha 5 kg", "Grãos e cereais", "pct", 21.5, 32.9, 30, 9],
    ["GRA-002", "Feijão carioca 1 kg", "Grãos e cereais", "pct", 6.9, 10.9, 40, 11],
    ["GRA-003", "Feijão preto 1 kg", "Grãos e cereais", "pct", 7.4, 11.9, 25, 6],
    ["GRA-004", "Aveia em flocos 500 g", "Grãos e cereais", "pct", 5.2, 9.5, 20, 4],
    ["GRA-005", "Granola artesanal 800 g", "Grãos e cereais", "pct", 18.7, 32.5, 10, 2],
    ["GRA-006", "Quinoa 500 g", "Grãos e cereais", "pct", 13.9, 24.9, 8, 1],
    ["LAT-001", "Leite integral 1 L", "Laticínios", "cx", 3.9, 6.29, 120, 40],
    ["LAT-002", "Queijo minas frescal kg", "Laticínios", "kg", 29.9, 49.9, 10, 3],
    ["LAT-003", "Manteiga com sal 200 g", "Laticínios", "un", 8.9, 14.9, 25, 7],
    ["LAT-004", "Iogurte natural 170 g", "Laticínios", "un", 2.1, 3.99, 60, 18],
    ["LAT-005", "Requeijão cremoso 200 g", "Laticínios", "un", 5.6, 9.49, 30, 8],
    ["LAT-006", "Queijo parmesão ralado 100 g", "Laticínios", "un", 7.8, 13.9, 15, 3],
    ["BEB-001", "Água mineral 1,5 L", "Bebidas", "un", 1.6, 3.5, 80, 25],
    ["BEB-002", "Suco de uva integral 1 L", "Bebidas", "un", 11.2, 19.9, 20, 5],
    ["BEB-003", "Chá mate 1 L", "Bebidas", "un", 3.4, 6.9, 30, 8],
    ["BEB-004", "Kombucha 300 ml", "Bebidas", "un", 6.8, 12.9, 18, 4],
    ["BEB-005", "Água de coco 1 L", "Bebidas", "un", 7.1, 12.5, 15, 4],
    ["BEB-006", "Refrigerante zero 2 L", "Bebidas", "un", 5.9, 9.99, 30, 9],
    ["LIM-001", "Detergente neutro 500 ml", "Limpeza", "un", 1.9, 3.49, 50, 10],
    ["LIM-002", "Sabão em pó 1 kg", "Limpeza", "cx", 11.5, 18.9, 15, 3],
    ["LIM-003", "Desinfetante 2 L", "Limpeza", "un", 6.2, 10.9, 20, 4],
    ["LIM-004", "Esponja dupla face (3 un)", "Limpeza", "pct", 3.1, 5.99, 25, 5],
    ["LIM-005", "Papel toalha (2 rolos)", "Limpeza", "pct", 4.8, 8.49, 30, 6],
    ["LIM-006", "Álcool 70% 1 L", "Limpeza", "un", 6.9, 11.9, 15, 2.5],
    ["EMB-001", "Sacola kraft média (50 un)", "Embalagens", "pct", 22.0, 38.0, 6, 0.8],
    ["EMB-002", "Pote de vidro 500 ml", "Embalagens", "un", 4.2, 7.9, 30, 3],
    ["EMB-003", "Filme PVC 28 cm x 30 m", "Embalagens", "un", 5.4, 9.9, 10, 1.2],
    ["EMB-004", "Saco zip 20 x 30 (100 un)", "Embalagens", "pct", 15.9, 27.9, 8, 0.9],
    ["EMB-005", "Bandeja de isopor (100 un)", "Embalagens", "pct", 13.2, 22.9, 6, 0.7],
    ["EMB-006", "Etiqueta adesiva (500 un)", "Embalagens", "pct", 9.9, 17.9, 5, 0.5],
  ];
  // Produtos que a "compra" esqueceu de repor nas últimas semanas (para o painel ter alertas reais).
  const SEM_REPOSICAO = new Set(["CAF-001", "LAT-002", "BEB-004", "LIM-002", "EMB-004", "GRA-006"]);

  const DIAS = 120;
  const hoje = new Date(); hoje.setHours(18, 0, 0, 0);
  const dataDe = (offset: number, hora: number) => { const d = new Date(hoje); d.setDate(d.getDate() - offset); d.setHours(hora, Math.floor(aleat() * 60), 0, 0); return agoraLocal(d); };

  const produtos = P.map(([sku, nome, c, unidade, custo, preco, minimo, taxa]) => ({
    id: criarProduto({ sku, nome, categoria_id: cat[c], unidade, custo_centavos: Math.round(custo * 100), preco_centavos: Math.round(preco * 100), estoque_minimo: minimo }),
    sku, minimo, taxa, estoque: 0,
  }));

  for (const p of produtos) {
    const r = registrarMovimento({ produto_id: p.id, tipo: "entrada", quantidade: p.minimo * 3, observacao: "Estoque inicial" }, 1, dataDe(DIAS, 8));
    p.estoque = r.estoque;
  }

  for (let off = DIAS - 1; off >= 0; off--) {
    const dSemana = new Date(hoje); dSemana.setDate(dSemana.getDate() - off);
    const dow = dSemana.getDay();
    const fator = (dow === 0 ? 0.35 : dow === 6 ? 1.25 : 1) * (0.85 + 0.3 * (1 - off / DIAS)); // fim de semana + crescimento leve
    for (const p of produtos) {
      // Reposição quando cai abaixo do mínimo (com atraso aleatório), exceto os "esquecidos" nos últimos 21 dias.
      if (p.estoque <= p.minimo && !(SEM_REPOSICAO.has(p.sku) && off < 21) && aleat() < 0.6) {
        p.estoque = registrarMovimento({ produto_id: p.id, tipo: "entrada", quantidade: p.minimo * 3, observacao: "Compra do fornecedor" }, 1, dataDe(off, 9)).estoque;
      }
      let q = 0; const media = p.taxa * fator;
      for (let i = 0; i < Math.ceil(media * 2); i++) if (aleat() < media / Math.ceil(media * 2)) q++;
      q = Math.min(q, p.estoque);
      if (q > 0) p.estoque = registrarMovimento({ produto_id: p.id, tipo: "saida", quantidade: q, observacao: "" }, 2, dataDe(off, 10 + Math.floor(aleat() * 8))).estoque;
    }
    if (off === 40) registrarMovimento({ produto_id: produtos[13].id, tipo: "ajuste", quantidade: -2, observacao: "Perda: validade vencida" }, 1, dataDe(off, 17));
  }

  const tot = (db().prepare("SELECT COUNT(*) n FROM movimentacoes").get() as { n: number }).n;
  const baixo = (db().prepare("SELECT COUNT(*) n FROM produtos WHERE estoque <= estoque_minimo").get() as { n: number }).n;
  return { produtos: produtos.length, movimentacoes: tot, abaixoDoMinimo: baixo };
}
