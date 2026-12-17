import Link from "next/link";
import { listarProdutos, listarMovimentos } from "@/lib/dados.ts";
import { moeda, dataHora } from "@/lib/formato.ts";
import FormMovimento from "@/componentes/form-movimento.tsx";

export const metadata = { title: "Movimentações" };
const TIPO: Record<string, string> = { entrada: "Entrada", saida: "Saída", ajuste: "Ajuste" };

export default async function Movimentacoes({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const tipo = (await searchParams).tipo;
  const produtos = listarProdutos().map(({ id, nome, sku, estoque, unidade }) => ({ id, nome, sku, estoque, unidade }));
  const movs = listarMovimentos({ tipo, limite: 60 });
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-[26px] font-bold tracking-tight">Movimentações</h1>
        <p className="text-[14px] text-tinta-2">Entradas de compra, saídas de venda e ajustes de inventário. O estoque nunca fica negativo.</p>
      </header>
      <FormMovimento produtos={produtos} />
      <section aria-labelledby="t-ult" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="t-ult" className="text-[15px] font-semibold">Últimas 60</h2>
          <nav aria-label="Filtrar por tipo" className="flex gap-1 text-[13px]">
            {[["", "Todas"], ["saida", "Saídas"], ["entrada", "Entradas"], ["ajuste", "Ajustes"]].map(([v, r]) => (
              <Link key={v} href={v ? `/movimentacoes?tipo=${v}` : "/movimentacoes"} aria-current={(tipo || "") === v ? "true" : undefined}
                className={`rounded-md px-2.5 py-1 font-semibold ${(tipo || "") === v ? "bg-marca text-white" : "text-tinta-2 hover:bg-white"}`}>{r}</Link>
            ))}
          </nav>
        </div>
        <div className="cartao overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead className="text-left text-tinta-2"><tr>
              <th className="px-4 py-2.5 font-medium">Data</th><th className="px-4 py-2.5 font-medium">Produto</th><th className="px-4 py-2.5 font-medium">Tipo</th>
              <th className="px-4 py-2.5 text-right font-medium">Qtd.</th><th className="px-4 py-2.5 text-right font-medium">Total</th><th className="px-4 py-2.5 font-medium">Por</th>
            </tr></thead>
            <tbody>{movs.map((m) => (
              <tr key={m.id} className="border-t border-linha/70">
                <td className="px-4 py-2 tabular-nums">{dataHora(m.data)}</td>
                <td className="px-4 py-2"><Link href={`/produtos/${m.produto_id}`} className="hover:underline">{m.produto}</Link></td>
                <td className="px-4 py-2">{TIPO[m.tipo]}{m.observacao ? <span className="block text-[12px] text-tinta-2">{m.observacao}</span> : null}</td>
                <td className="px-4 py-2 text-right tabular-nums">{m.tipo === "saida" ? `−${m.quantidade}` : m.quantidade > 0 ? `+${m.quantidade}` : m.quantidade}</td>
                <td className="px-4 py-2 text-right tabular-nums">{moeda(Math.abs(m.quantidade) * m.valor_unit_centavos)}</td>
                <td className="px-4 py-2 text-tinta-2">{m.usuario ?? "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
