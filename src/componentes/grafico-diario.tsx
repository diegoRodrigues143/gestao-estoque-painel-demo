"use client";
// Faturamento por dia: barras finas ancoradas na base, 1 série (azul), eixo único, grade discreta,
// dica ao passar o mouse com área de toque maior que a barra, e alternância para tabela.
import { useEffect, useRef, useState } from "react";
import { dataCurta, marcasEixo, moeda, moedaCurta } from "@/lib/formato.ts";

type Ponto = { dia: string; faturamento: number };
const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export default function GraficoDiario({ serie }: { serie: Ponto[] }) {
  const [foco, setFoco] = useState<number | null>(null);
  const [tabela, setTabela] = useState(false);
  // Largura real do cartão: o texto do eixo mantém 11 px em qualquer tela (nada de encolher o SVG inteiro).
  const caixa = useRef<HTMLDivElement>(null);
  const [L, setL] = useState(720);
  useEffect(() => {
    const el = caixa.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setL(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, [tabela]);
  const A = L < 500 ? 200 : 240, esq = 56, dir = 4, topo = 12, base = 28;
  const larg = L - esq - dir, alt = A - topo - base;
  const marcas = marcasEixo(Math.max(...serie.map((p) => p.faturamento), 1));
  const max = marcas[marcas.length - 1];
  const passo = larg / serie.length;
  const lb = Math.max(1.5, passo - 2); // 2 px de respiro entre barras
  const y = (v: number) => topo + alt - (v / max) * alt;
  const cadaN = Math.ceil(serie.length / Math.max(3, Math.floor(L / 90)));
  const total = serie.reduce((s, p) => s + p.faturamento, 0);

  return (
    <figure className="cartao p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <figcaption>
          <h2 className="text-[15px] font-semibold">Faturamento por dia</h2>
          <p className="text-[13px] text-tinta-2">Saídas a preço de venda · total {moeda(total)}</p>
        </figcaption>
        <button type="button" onClick={() => setTabela(!tabela)} className="text-[13px] font-semibold text-marca hover:underline">
          {tabela ? "Ver gráfico" : "Ver tabela"}
        </button>
      </div>

      {tabela ? (
        <div className="max-h-[260px] overflow-auto">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-superficie text-left text-tinta-2"><tr><th className="py-1.5 font-medium">Dia</th><th className="py-1.5 text-right font-medium">Faturamento</th></tr></thead>
            <tbody>{serie.map((p) => (
              <tr key={p.dia} className="border-t border-linha/60"><td className="py-1.5">{dataCurta(p.dia)} ({DIAS_SEMANA[new Date(p.dia + "T12:00").getDay()]})</td><td className="py-1.5 text-right tabular-nums">{moeda(p.faturamento)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="relative" ref={caixa}>
          <svg viewBox={`0 0 ${L} ${A}`} width={L} height={A} className="block max-w-full" role="img" aria-label={`Faturamento diário em ${serie.length} dias, total ${moeda(total)}`}
            onMouseLeave={() => setFoco(null)}>
            {marcas.map((m) => (
              <g key={m}>
                <line x1={esq} x2={L - dir} y1={y(m)} y2={y(m)} stroke={m === 0 ? "var(--color-eixo)" : "var(--color-grade)"} strokeWidth="1" />
                <text x={esq - 8} y={y(m)} dy="0.32em" textAnchor="end" fontSize="11" fill="var(--color-tinta-2)">{moedaCurta(m)}</text>
              </g>
            ))}
            {serie.map((p, i) => {
              const x = esq + i * passo + (passo - lb) / 2;
              const h = Math.max(0, y(0) - y(p.faturamento));
              const r = Math.min(4, lb / 2, h);
              return (
                <g key={p.dia}>
                  {h > 0 && (
                    <path d={`M${x},${y(0)} V${y(0) - h + r} Q${x},${y(0) - h} ${x + r},${y(0) - h} H${x + lb - r} Q${x + lb},${y(0) - h} ${x + lb},${y(0) - h + r} V${y(0)} Z`}
                      fill="var(--color-serie-1)" opacity={foco === null || foco === i ? 1 : 0.45} />
                  )}
                  {i % cadaN === 0 && <text x={x + lb / 2} y={A - 8} textAnchor="middle" fontSize="11" fill="var(--color-tinta-2)">{dataCurta(p.dia)}</text>}
                  <rect x={esq + i * passo} y={topo} width={passo} height={alt} fill="transparent" onMouseEnter={() => setFoco(i)} onFocus={() => setFoco(i)} />
                </g>
              );
            })}
          </svg>
          {foco !== null && (
            <div className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-lg border border-linha bg-white px-3 py-2 text-[12px] shadow-md"
              style={{ left: `${((esq + foco * passo + passo / 2) / L) * 100}%` }}>
              <p className="text-tinta-2">{dataCurta(serie[foco].dia)} · {DIAS_SEMANA[new Date(serie[foco].dia + "T12:00").getDay()]}</p>
              <p className="font-semibold tabular-nums">{moeda(serie[foco].faturamento)}</p>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
