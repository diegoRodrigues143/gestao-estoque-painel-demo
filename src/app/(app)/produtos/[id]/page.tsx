import Link from "next/link";
import { notFound } from "next/navigation";
import { obterProduto, categorias, listarMovimentos } from "@/lib/dados.ts";
import { exigirUsuario } from "@/lib/sessao.ts";
import { moeda, dataHora } from "@/lib/formato.ts";
import FormProduto from "@/componentes/form-produto.tsx";
import FormMovimento from "@/componentes/form-movimento.tsx";
import BotaoConfirmar from "@/componentes/botao-confirmar.tsx";
import Situacao from "@/componentes/situacao.tsx";
import { excluir, reativar } from "../../acoes.ts";

const TIPO: Record<string, string> = { entrada: "Entrada", saida: "Saída", ajuste: "Ajuste" };

export default async function Produto({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const u = await exigirUsuario();
  const id = Number((await params).id);
  const p = Number.isInteger(id) ? obterProduto(id) : null;
  if (!p) notFound();
  const salvo = (await searchParams).salvo === "1";
  const movs = listarMovimentos({ produto_id: p.id, limite: 30 });
  const admin = u.papel === "admin";
  const margem = p.preco_centavos ? (p.preco_centavos - p.custo_centavos) / p.preco_centavos : 0;

  return (
    <div className="space-y-6">
      <Link href="/produtos" className="text-[13px] font-semibold text-marca hover:underline">← Produtos</Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[13px] text-tinta-2">{p.sku} · {p.categoria}{p.ativo ? "" : " · arquivado"}</p>
          <h1 className="text-[26px] font-bold tracking-tight">{p.nome}</h1>
        </div>
        <dl className="flex gap-6 text-[13px]">
          <div><dt className="text-tinta-2">Estoque</dt><dd className="text-[20px] font-bold tabular-nums">{p.estoque} <span className="text-[13px] font-normal text-tinta-2">{p.unidade}</span></dd></div>
          <div><dt className="text-tinta-2">Mínimo</dt><dd className="text-[20px] font-bold tabular-nums">{p.estoque_minimo}</dd></div>
          <div><dt className="text-tinta-2">Margem</dt><dd className="text-[20px] font-bold tabular-nums">{(margem * 100).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%</dd></div>
          <div><dt className="text-tinta-2">Situação</dt><dd className="pt-1.5"><Situacao estoque={p.estoque} minimo={p.estoque_minimo} /></dd></div>
        </dl>
      </header>

      {salvo && <p role="status" className="rounded-lg border border-linha bg-white px-4 py-3 text-[14px] font-medium text-bom-texto">Produto salvo.</p>}

      {p.ativo ? (
        <section aria-labelledby="t-mov" className="space-y-2">
          <h2 id="t-mov" className="text-[15px] font-semibold">Registrar movimentação</h2>
          <FormMovimento produtos={[]} produtoFixo={p.id} />
        </section>
      ) : (
        <div className="cartao flex flex-wrap items-center justify-between gap-3 p-5 text-[14px]">
          <span>Produto arquivado: não aparece nas listas nem aceita movimentações.</span>
          {admin && <form action={reativar}><input type="hidden" name="id" value={p.id} /><button className="botao-sec">Reativar</button></form>}
        </div>
      )}

      <section aria-labelledby="t-dados" className="space-y-2">
        <h2 id="t-dados" className="text-[15px] font-semibold">Dados do produto {admin ? "" : <span className="font-normal text-tinta-2">(só a gestão edita)</span>}</h2>
        <FormProduto categorias={categorias()} somenteLeitura={!admin} inicial={{
          id: p.id, sku: p.sku, nome: p.nome, categoria_id: p.categoria_id, unidade: p.unidade,
          custo: (p.custo_centavos / 100).toFixed(2).replace(".", ","), preco: (p.preco_centavos / 100).toFixed(2).replace(".", ","), estoque_minimo: p.estoque_minimo,
        }} />
      </section>

      <section aria-labelledby="t-hist" className="space-y-2">
        <h2 id="t-hist" className="text-[15px] font-semibold">Últimas movimentações</h2>
        <div className="cartao overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead className="text-left text-tinta-2"><tr>
              <th className="px-4 py-2.5 font-medium">Data</th><th className="px-4 py-2.5 font-medium">Tipo</th>
              <th className="px-4 py-2.5 text-right font-medium">Qtd.</th><th className="px-4 py-2.5 text-right font-medium">Valor unit.</th>
              <th className="px-4 py-2.5 font-medium">Por</th><th className="px-4 py-2.5 font-medium">Observação</th>
            </tr></thead>
            <tbody>{movs.map((m) => (
              <tr key={m.id} className="border-t border-linha/70">
                <td className="px-4 py-2 tabular-nums">{dataHora(m.data)}</td><td className="px-4 py-2">{TIPO[m.tipo]}</td>
                <td className="px-4 py-2 text-right tabular-nums">{m.tipo === "saida" ? `−${m.quantidade}` : m.quantidade > 0 ? `+${m.quantidade}` : m.quantidade}</td>
                <td className="px-4 py-2 text-right tabular-nums">{moeda(m.valor_unit_centavos)}</td>
                <td className="px-4 py-2 text-tinta-2">{m.usuario ?? "—"}</td><td className="px-4 py-2 text-tinta-2">{m.observacao ?? ""}</td>
              </tr>
            ))}
            {movs.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-tinta-2">Sem movimentações.</td></tr>}</tbody>
          </table>
        </div>
      </section>

      {admin && p.ativo ? (
        <form action={excluir} className="border-t border-linha pt-5">
          <input type="hidden" name="id" value={p.id} />
          <BotaoConfirmar mensagem={movs.length ? "Este produto tem histórico e será ARQUIVADO (pode ser reativado). Continuar?" : "Excluir este produto definitivamente?"}
            className="text-[13px] font-semibold text-critico-texto hover:underline">{movs.length ? "Arquivar produto" : "Excluir produto"}</BotaoConfirmar>
        </form>
      ) : null}
    </div>
  );
}
