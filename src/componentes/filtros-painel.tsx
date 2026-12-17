"use client";
// Filtros numa linha, acima dos gráficos: período (segmentado) + categoria. Ficam na URL (dá para compartilhar o link).
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function FiltrosPainel({ dias, categoria, categorias }: { dias: number; categoria?: number; categorias: { id: number; nome: string }[] }) {
  const router = useRouter();
  const url = (d: number, c?: number) => `/?dias=${d}${c ? `&categoria=${c}` : ""}`;
  return (
    <div className="flex flex-wrap items-center gap-3 lg:flex-nowrap">
      <div role="group" aria-label="Período" className="inline-flex rounded-lg border border-linha bg-white p-0.5">
        {[7, 30, 90].map((d) => (
          <Link key={d} href={url(d, categoria)} aria-current={d === dias ? "true" : undefined}
            className={`rounded-md px-3 py-1.5 text-[13px] font-semibold transition ${d === dias ? "bg-marca text-white" : "text-tinta-2 hover:text-tinta"}`}>
            {d} dias
          </Link>
        ))}
      </div>
      <label className="sr-only" htmlFor="filtro-categoria">Categoria</label>
      <select id="filtro-categoria" className="campo w-auto py-1.5 text-[13px]" value={categoria || ""}
        onChange={(e) => router.push(url(dias, Number(e.target.value) || undefined))}>
        <option value="">Todas as categorias</option>
        {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
      </select>
    </div>
  );
}
