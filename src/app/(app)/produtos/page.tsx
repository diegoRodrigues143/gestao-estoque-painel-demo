import Link from "next/link";
import { listarProdutos, categorias } from "@/lib/dados.ts";
import { usuarioAtual } from "@/lib/sessao.ts";
import { moeda } from "@/lib/formato.ts";
import Situacao from "@/componentes/situacao.tsx";

export const metadata = { title: "Produtos" };

type Busca = Promise<{ q?: string; categoria?: string; situacao?: string; arquivados?: string; aviso?: string }>;

const AVISOS: Record<string, string> = {
  excluido: "Produto excluído.",
  arquivado: "O produto tinha movimentações, então foi arquivado (o histórico e os relatórios continuam corretos).",
};

export default async function Produtos({ searchParams }: { searchParams: Busca }) {
  const sp = await searchParams;
  const u = await usuarioAtual();
  const cats = categorias();
  const situacao = sp.situacao === "baixo" || sp.situacao === "zerado" ? sp.situacao : "todos";
  const lista = listarProdutos({
    busca: sp.q?.trim() || undefined, categoria_id: Number(sp.categoria) || undefined, situacao, incluirArquivados: sp.arquivados === "1",
  });

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight">Produtos</h1>
          <p className="text-[14px] text-tinta-2">{lista.length} produto{lista.length === 1 ? "" : "s"}</p>
        </div>
        {u?.papel === "admin" && <Link href="/produtos/novo" className="botao">Novo produto</Link>}
      </header>

      {sp.aviso && AVISOS[sp.aviso] && <p role="status" className="rounded-lg border border-linha bg-white px-4 py-3 text-[14px]">{AVISOS[sp.aviso]}</p>}

      <form className="flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-[220px] flex-1">
          <label htmlFor="q" className="rotulo">Buscar</label>
          <input id="q" name="q" defaultValue={sp.q} placeholder="Nome ou SKU" className="campo" />
        </div>
        <div>
          <label htmlFor="categoria" className="rotulo">Categoria</label>
          <select id="categoria" name="categoria" defaultValue={sp.categoria || ""} className="campo">
            <option value="">Todas</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="situacao" className="rotulo">Situação</label>
          <select id="situacao" name="situacao" defaultValue={situacao} className="campo">
            <option value="todos">Todas</option><option value="baixo">Precisa repor</option><option value="zerado">Zerado</option>
          </select>
        </div>
        <label className="flex items-center gap-2 pb-2.5 text-[13px]"><input type="checkbox" name="arquivados" value="1" defaultChecked={sp.arquivados === "1"} /> Mostrar arquivados</label>
        <button className="botao-sec">Filtrar</button>
      </form>

      <div className="cartao overflow-hidden">
        <table className="w-full text-[14px]">
          <thead className="bg-plano/60 text-left text-[12px] uppercase tracking-[.04em] text-tinta-2">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Produto</th>
              <th className="hidden px-4 py-2.5 font-semibold md:table-cell">Categoria</th>
              <th className="hidden px-4 py-2.5 text-right font-semibold sm:table-cell">Preço</th>
              <th className="px-4 py-2.5 text-right font-semibold">Estoque</th>
              <th className="px-4 py-2.5 font-semibold">Situação</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id} className={`border-t border-linha/70 hover:bg-plano/40 ${p.ativo ? "" : "opacity-60"}`}>
                <td className="px-4 py-2.5">
                  <Link href={`/produtos/${p.id}`} className="font-medium hover:underline">{p.nome}</Link>
                  <span className="block text-[12px] text-tinta-2">{p.sku}{p.ativo ? "" : " · arquivado"}</span>
                </td>
                <td className="hidden px-4 py-2.5 text-tinta-2 md:table-cell">{p.categoria}</td>
                <td className="hidden px-4 py-2.5 text-right tabular-nums sm:table-cell">{moeda(p.preco_centavos)}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{p.estoque} <span className="text-tinta-2">{p.unidade}</span></td>
                <td className="px-4 py-2.5"><Situacao estoque={p.estoque} minimo={p.estoque_minimo} /></td>
              </tr>
            ))}
            {lista.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-tinta-2">Nenhum produto encontrado com esses filtros.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
