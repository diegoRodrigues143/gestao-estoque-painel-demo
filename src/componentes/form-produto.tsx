"use client";
import { useActionState } from "react";
import { salvarProduto, type EstadoForm } from "@/app/(app)/acoes.ts";

type Inicial = { id?: number; sku?: string; nome?: string; categoria_id?: number; unidade?: string; custo?: string; preco?: string; estoque_minimo?: number };

export default function FormProduto({ inicial = {}, categorias, somenteLeitura = false }: {
  inicial?: Inicial; categorias: { id: number; nome: string }[]; somenteLeitura?: boolean;
}) {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(salvarProduto, {});
  const v = (k: keyof Inicial) => estado.valores?.[k] ?? (inicial[k] !== undefined ? String(inicial[k]) : "");
  const e = estado.erros || {};
  const campo = (nome: string, rotulo: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={nome} className="rotulo">{rotulo}</label>
      <input id={nome} name={nome} defaultValue={v(nome as keyof Inicial)} aria-invalid={!!e[nome]} aria-describedby={e[nome] ? `${nome}-erro` : undefined}
        disabled={somenteLeitura} className="campo disabled:bg-plano" {...extra} />
      {e[nome] && <p id={`${nome}-erro`} className="erro-campo">{e[nome]}</p>}
    </div>
  );
  return (
    <form action={acao} className="cartao grid gap-4 p-5 sm:grid-cols-2" noValidate key={JSON.stringify(estado.valores ?? {})}>
      {inicial.id && <input type="hidden" name="id" value={inicial.id} />}
      {campo("nome", "Nome do produto", { required: true, maxLength: 120 })}
      {campo("sku", "SKU (código)", { required: true, placeholder: "Ex.: CAF-010", className: "campo uppercase disabled:bg-plano" })}
      <div>
        <label htmlFor="categoria_id" className="rotulo">Categoria</label>
        <select id="categoria_id" name="categoria_id" defaultValue={v("categoria_id")} aria-invalid={!!e.categoria_id} disabled={somenteLeitura} className="campo disabled:bg-plano">
          <option value="">Escolha…</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        {e.categoria_id && <p className="erro-campo">{e.categoria_id}</p>}
      </div>
      <div>
        <label htmlFor="unidade" className="rotulo">Unidade</label>
        <select id="unidade" name="unidade" defaultValue={v("unidade") || "un"} disabled={somenteLeitura} className="campo disabled:bg-plano">
          <option value="un">Unidade (un)</option><option value="kg">Quilo (kg)</option><option value="cx">Caixa (cx)</option>
          <option value="pct">Pacote (pct)</option><option value="l">Litro (l)</option>
        </select>
      </div>
      {campo("custo", "Custo (R$)", { inputMode: "decimal", placeholder: "0,00" })}
      {campo("preco", "Preço de venda (R$)", { inputMode: "decimal", placeholder: "0,00" })}
      {campo("estoque_minimo", "Estoque mínimo", { inputMode: "numeric" })}
      <div className="flex items-end text-[13px] text-tinta-2">O estoque em si muda só por movimentações (entrada, saída ou ajuste), para manter o histórico.</div>
      {estado.erro && <p role="alert" className="rounded-lg bg-critico/8 px-3 py-2 text-[14px] font-medium text-critico-texto sm:col-span-2">{estado.erro}</p>}
      {!somenteLeitura && <div className="sm:col-span-2"><button className="botao" disabled={pendente}>{pendente ? "Salvando…" : "Salvar produto"}</button></div>}
    </form>
  );
}
