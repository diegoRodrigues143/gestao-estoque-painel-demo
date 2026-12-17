"use client";
// Faturamento por categoria: barras horizontais (magnitude, 1 série), nomes à esquerda, valor direto na ponta.
import { useState } from "react";
import { moeda, moedaCurta } from "@/lib/formato.ts";

type Item = { categoria: string; faturamento: number };

export default function GraficoCategorias({ itens }: { itens: Item[] }) {
  const [foco, setFoco] = useState<string | null>(null);
  const total = itens.reduce((s, i) => s + i.faturamento, 0);
  const max = Math.max(...itens.map((i) => i.faturamento), 1);
  return (
    <figure className="cartao p-5">
      <figcaption className="mb-4">
        <h2 className="text-[15px] font-semibold">Faturamento por categoria</h2>
        <p className="text-[13px] text-tinta-2">Participação no período</p>
      </figcaption>
      {itens.length === 0 ? <p className="py-8 text-center text-[14px] text-tinta-2">Sem vendas no período.</p> : (
        <ul className="space-y-3" onMouseLeave={() => setFoco(null)}>
          {itens.map((i) => {
            const pct = total ? (i.faturamento / total) * 100 : 0;
            return (
              <li key={i.categoria} onMouseEnter={() => setFoco(i.categoria)} className="group relative">
                <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="font-medium">{i.categoria}</span>
                  <span className="tabular-nums text-tinta-2">{moedaCurta(i.faturamento)} · {pct.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-plano">
                  <div className="h-2.5 rounded-full bg-serie-1 transition-opacity" style={{ width: `${(i.faturamento / max) * 100}%`, opacity: foco === null || foco === i.categoria ? 1 : 0.45 }} />
                </div>
                {foco === i.categoria && (
                  <div className="pointer-events-none absolute right-0 top-full z-10 mt-1 rounded-lg border border-linha bg-white px-3 py-1.5 text-[12px] shadow-md">
                    <span className="font-semibold tabular-nums">{moeda(i.faturamento)}</span> <span className="text-tinta-2">em {i.categoria}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </figure>
  );
}
