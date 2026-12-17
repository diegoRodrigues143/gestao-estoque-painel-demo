// Validação pura (sem banco): usada pelas ações do servidor e pelos testes.

export type Erros = Record<string, string>;

/** "12,50" | "12.50" | "1.234,56" -> 1250 / 123456 centavos. null se inválido. */
export function reaisParaCentavos(texto: string): number | null {
  const t = String(texto ?? "").trim().replace(/^R\$\s*/i, "");
  if (!t) return null;
  let normal = t;
  if (t.includes(",")) normal = t.replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100);
}

export function centavosParaReais(c: number): string {
  return (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export type ProdutoEntrada = {
  sku: string; nome: string; categoria_id: number; unidade: string;
  custo_centavos: number; preco_centavos: number; estoque_minimo: number;
};

export function validarProduto(f: Record<string, unknown>): { dados?: ProdutoEntrada; erros: Erros } {
  const erros: Erros = {};
  const sku = String(f.sku ?? "").trim().toUpperCase();
  const nome = String(f.nome ?? "").trim();
  const unidade = String(f.unidade ?? "un").trim() || "un";
  const categoria_id = Number(f.categoria_id);
  const custo = reaisParaCentavos(String(f.custo ?? ""));
  const preco = reaisParaCentavos(String(f.preco ?? ""));
  const minimo = Number(String(f.estoque_minimo ?? "0").trim() || "0");

  if (!/^[A-Z0-9-]{3,20}$/.test(sku)) erros.sku = "Use de 3 a 20 letras, números ou hífen.";
  if (nome.length < 3 || nome.length > 120) erros.nome = "Informe um nome entre 3 e 120 caracteres.";
  if (!Number.isInteger(categoria_id) || categoria_id <= 0) erros.categoria_id = "Escolha uma categoria.";
  if (!["un", "kg", "cx", "pct", "l"].includes(unidade)) erros.unidade = "Unidade inválida.";
  if (custo === null) erros.custo = "Informe o custo (ex.: 12,50).";
  if (preco === null) erros.preco = "Informe o preço de venda (ex.: 19,90).";
  if (custo !== null && preco !== null && preco < custo) erros.preco = "O preço de venda está abaixo do custo.";
  if (!Number.isInteger(minimo) || minimo < 0 || minimo > 100000) erros.estoque_minimo = "Use um número inteiro de 0 a 100000.";

  if (Object.keys(erros).length) return { erros };
  return { erros, dados: { sku, nome, categoria_id, unidade, custo_centavos: custo!, preco_centavos: preco!, estoque_minimo: minimo } };
}

export type MovimentoEntrada = { produto_id: number; tipo: "entrada" | "saida" | "ajuste"; quantidade: number; observacao: string };

export function validarMovimento(f: Record<string, unknown>): { dados?: MovimentoEntrada; erros: Erros } {
  const erros: Erros = {};
  const produto_id = Number(f.produto_id);
  const tipo = String(f.tipo ?? "");
  const quantidade = Number(String(f.quantidade ?? "").trim());
  const observacao = String(f.observacao ?? "").trim().slice(0, 300);
  if (!Number.isInteger(produto_id) || produto_id <= 0) erros.produto_id = "Escolha um produto.";
  if (!["entrada", "saida", "ajuste"].includes(tipo)) erros.tipo = "Escolha o tipo.";
  if (!Number.isInteger(quantidade) || quantidade === 0 || Math.abs(quantidade) > 100000) erros.quantidade = "Informe um número inteiro diferente de zero.";
  else if (tipo !== "ajuste" && quantidade < 0) erros.quantidade = "Para entrada e saída, use um número positivo.";
  if (tipo === "ajuste" && observacao.length < 5) erros.observacao = "Explique o motivo do ajuste.";
  if (Object.keys(erros).length) return { erros };
  return { erros, dados: { produto_id, tipo: tipo as MovimentoEntrada["tipo"], quantidade, observacao } };
}

/** Quanto o estoque muda com o movimento. */
export function efeitoNoEstoque(tipo: MovimentoEntrada["tipo"], quantidade: number): number {
  return tipo === "saida" ? -quantidade : quantidade;
}
