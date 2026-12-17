"use client";
import { useActionState, useState } from "react";
import { movimentar, type EstadoForm } from "@/app/(app)/acoes.ts";

type Opcao = { id: number; nome: string; sku: string; estoque: number; unidade: string };

export default function FormMovimento({ produtos, produtoFixo }: { produtos: Opcao[]; produtoFixo?: number }) {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(movimentar, {});
  const [tipo, setTipo] = useState(estado.valores?.tipo || "saida");
  const e = estado.erros || {};
  return (
    <form action={acao} className="cartao grid gap-4 p-5 sm:grid-cols-[1.6fr_1fr_0.8fr]" noValidate key={estado.ok ?? estado.erro ?? JSON.stringify(e)}>
      {produtoFixo ? <input type="hidden" name="produto_id" value={produtoFixo} /> : (
        <div>
          <label htmlFor="produto_id" className="rotulo">Produto</label>
          <select id="produto_id" name="produto_id" defaultValue={estado.valores?.produto_id || ""} aria-invalid={!!e.produto_id} className="campo">
            <option value="">Escolha…</option>
            {produtos.map((p) => <option key={p.id} value={p.id}>{p.nome} ({p.sku}) · {p.estoque} {p.unidade}</option>)}
          </select>
          {e.produto_id && <p className="erro-campo">{e.produto_id}</p>}
        </div>
      )}
      <fieldset>
        <legend className="rotulo">Tipo</legend>
        <div className="inline-flex rounded-lg border border-linha bg-white p-0.5">
          {[["saida", "Saída"], ["entrada", "Entrada"], ["ajuste", "Ajuste"]].map(([valor, rotulo]) => (
            <label key={valor} className={`cursor-pointer rounded-md px-3 py-1.5 text-[13px] font-semibold ${tipo === valor ? "bg-marca text-white" : "text-tinta-2"}`}>
              <input type="radio" name="tipo" value={valor} checked={tipo === valor} onChange={() => setTipo(valor)} className="sr-only" />{rotulo}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="quantidade" className="rotulo">Quantidade</label>
        <input id="quantidade" name="quantidade" inputMode="numeric" defaultValue={estado.erro || Object.keys(e).length ? estado.valores?.quantidade : ""}
          aria-invalid={!!e.quantidade} placeholder={tipo === "ajuste" ? "Ex.: -2" : "Ex.: 5"} className="campo" />
        {e.quantidade && <p className="erro-campo">{e.quantidade}</p>}
      </div>
      <div className="sm:col-span-3">
        <label htmlFor="observacao" className="rotulo">Observação {tipo === "ajuste" ? "(obrigatória no ajuste)" : "(opcional)"}</label>
        <input id="observacao" name="observacao" maxLength={300} defaultValue={estado.erro || Object.keys(e).length ? estado.valores?.observacao : ""}
          aria-invalid={!!e.observacao} placeholder={tipo === "ajuste" ? "Ex.: perda por validade, contagem do inventário" : "Ex.: pedido 1043"} className="campo" />
        {e.observacao && <p className="erro-campo">{e.observacao}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <button className="botao" disabled={pendente}>{pendente ? "Registrando…" : "Registrar movimentação"}</button>
        {estado.ok && <p role="status" className="text-[14px] font-semibold text-bom-texto">{estado.ok}</p>}
        {estado.erro && <p role="alert" className="text-[14px] font-semibold text-critico-texto">{estado.erro}</p>}
      </div>
    </form>
  );
}
