export const moeda = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** R$ 12,3 mil · R$ 1,2 mi (eixos e rótulos curtos). */
export function moedaCurta(c: number): string {
  const r = c / 100;
  if (Math.abs(r) >= 1e6) return `R$ ${(r / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (Math.abs(r) >= 1e3) return `R$ ${(r / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return `R$ ${r.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
}

export const numero = (n: number) => n.toLocaleString("pt-BR");

export function dataCurta(dia: string): string {
  const [, m, d] = dia.split("-");
  return `${d}/${m}`;
}

export function dataHora(s: string): string {
  const [dia, hora] = s.split(" ");
  const [a, m, d] = dia.split("-");
  return `${d}/${m}/${a} ${hora?.slice(0, 5) ?? ""}`;
}

/** Até ~4 marcas "redondas" de 0 até o máximo. */
export function marcasEixo(max: number): number[] {
  if (max <= 0) return [0];
  const bruto = max / 4;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto)!;
  const marcas = [];
  for (let v = 0; v <= max + passo * 0.001; v += passo) marcas.push(v);
  if (marcas[marcas.length - 1] < max) marcas.push(marcas[marcas.length - 1] + passo);
  return marcas;
}
