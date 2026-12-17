import Link from "next/link";
import { painel, categorias } from "@/lib/dados.ts";
import { moeda, moedaCurta, numero, dataCurta } from "@/lib/formato.ts";
import FiltrosPainel from "@/componentes/filtros-painel.tsx";
import GraficoDiario from "@/componentes/grafico-diario.tsx";
import GraficoCategorias from "@/componentes/grafico-categorias.tsx";
import { IconeAlerta, IconeCritico, SetaBaixo, SetaCima } from "@/componentes/icones.tsx";

export const metadata = { title: "Painel" };

type Busca = Promise<{ dias?: string; categoria?: string }>;

export default async function Painel({ searchParams }: { searchParams: Busca }) {
  const sp = await searchParams;
  const dias = [7, 30, 90].includes(Number(sp.dias)) ? Number(sp.dias) : 30;
  const cats = categorias();
  const categoria = cats.some((c) => c.id === Number(sp.categoria)) ? Number(sp.categoria) : undefined;
  const p = painel(dias, categoria);
  const k = p.kpis;
  const variacao = k.faturamentoAnterior ? (k.faturamento - k.faturamentoAnterior) / k.faturamentoAnterior : null;
  const semComparacao = k.faturamentoAnterior === null;
  const margemPct = k.faturamento ? k.margem / k.faturamento : 0;
  const nomeCat = cats.find((c) => c.id === categoria)?.nome;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Painel</h1>
          <p className="text-[14px] text-tinta-2">{dataCurta(p.periodo.inicio)} a {dataCurta(p.periodo.fim)}{nomeCat ? ` · ${nomeCat}` : " · todas as categorias"}</p>
        </div>
        <FiltrosPainel dias={dias} categoria={categoria} categorias={cats} />
      </header>

      <section aria-label="Indicadores" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="cartao p-4">
          <p className="text-[13px] text-tinta-2">Faturamento</p>
          <p className="mt-1 text-[24px] font-bold tabular-nums tracking-tight">{moedaCurta(k.faturamento)}</p>
          {semComparacao && <p className="mt-1 text-[12px] text-tinta-2">sem histórico de {dias} dias antes para comparar</p>}
          {variacao !== null && (
            <p className={`mt-1 inline-flex items-center gap-1 text-[12px] font-semibold ${variacao >= 0 ? "text-bom-texto" : "text-critico-texto"}`}>
              {variacao >= 0 ? <SetaCima /> : <SetaBaixo />}
              {Math.abs(variacao * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% <span className="font-normal text-tinta-2">vs. {dias} dias anteriores</span>
            </p>
          )}
        </div>
        <div className="cartao p-4">
          <p className="text-[13px] text-tinta-2">Margem bruta</p>
          <p className="mt-1 text-[24px] font-bold tabular-nums tracking-tight">{moedaCurta(k.margem)}</p>
          <p className="mt-1 text-[12px] text-tinta-2">{(margemPct * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do faturamento · {numero(k.itensVendidos)} itens</p>
        </div>
        <div className="cartao p-4">
          <p className="text-[13px] text-tinta-2">Valor em estoque</p>
          <p className="mt-1 text-[24px] font-bold tabular-nums tracking-tight">{moedaCurta(k.valorEstoque)}</p>
          <p className="mt-1 text-[12px] text-tinta-2">a preço de custo, hoje</p>
        </div>
        <Link href="/produtos?situacao=baixo" className="cartao block p-4 transition hover:border-tinta-2/40">
          <p className="text-[13px] text-tinta-2">Precisam de reposição</p>
          <p className="mt-1 text-[24px] font-bold tabular-nums tracking-tight">{k.abaixoMinimo}</p>
          <p className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-critico-texto">
            {k.zerados > 0 ? <><IconeCritico /> {k.zerados} zerado{k.zerados > 1 ? "s" : ""}</> : <span className="font-normal text-tinta-2">nenhum zerado</span>}
          </p>
        </Link>
      </section>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr] [&>*]:min-w-0">
        <GraficoDiario serie={p.serie} />
        <GraficoCategorias itens={p.porCategoria} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr] [&>*]:min-w-0">
        <section className="cartao p-5" aria-labelledby="t-criticos">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="t-criticos" className="text-[15px] font-semibold">Estoque crítico</h2>
            <Link href="/produtos?situacao=baixo" className="text-[13px] font-semibold text-marca hover:underline">Ver todos</Link>
          </div>
          {p.criticos.length === 0 ? <p className="py-6 text-center text-[14px] text-tinta-2">Nenhum produto abaixo do mínimo.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="text-left text-tinta-2"><tr>
                  <th className="pb-2 font-medium">Produto</th><th className="pb-2 font-medium">Situação</th>
                  <th className="hidden pb-2 text-right font-medium sm:table-cell">Estoque / mín.</th><th className="hidden pb-2 text-right font-medium sm:table-cell">Dura cerca de</th>
                </tr></thead>
                <tbody>{p.criticos.map((c) => (
                  <tr key={c.id} className="border-t border-linha/70">
                    <td className="py-2"><Link href={`/produtos/${c.id}`} className="font-medium hover:underline">{c.nome}</Link><span className="block text-[12px] text-tinta-2">{c.sku}<span className="sm:hidden"> · {c.estoque} de {c.minimo} {c.unidade}</span></span></td>
                    <td className="py-2">{c.estoque === 0
                      ? <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-critico-texto"><IconeCritico /> Zerado</span>
                      : <span className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-alerta-texto"><span className="text-alerta"><IconeAlerta /></span> Repor</span>}</td>
                    <td className="hidden py-2 text-right tabular-nums sm:table-cell">{c.estoque} / {c.minimo} {c.unidade}</td>
                    <td className="hidden py-2 text-right tabular-nums sm:table-cell">{c.coberturaDias === null ? "sem saídas" : c.coberturaDias === 0 ? "menos de 1 dia" : `${c.coberturaDias} dia${c.coberturaDias > 1 ? "s" : ""}`}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="cartao p-5" aria-labelledby="t-top">
          <h2 id="t-top" className="mb-3 text-[15px] font-semibold">Mais vendidos</h2>
          <ol className="space-y-2.5">
            {p.maisVendidos.map((m, i) => (
              <li key={m.produto} className="flex items-baseline gap-3 text-[13px]">
                <span className="w-4 text-tinta-2 tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{m.produto}</span>
                <span className="tabular-nums text-tinta-2">{numero(m.quantidade)} un</span>
                <span className="w-[88px] text-right font-semibold tabular-nums">{moeda(m.faturamento)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
