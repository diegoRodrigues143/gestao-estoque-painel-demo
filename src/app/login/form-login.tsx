"use client";
import { useActionState } from "react";
import { entrar, type EstadoLogin } from "./acoes.ts";

export default function FormLogin() {
  const [estado, acao, pendente] = useActionState<EstadoLogin, FormData>(entrar, {});
  return (
    <form action={acao} className="cartao space-y-4 p-6 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
      <div>
        <label htmlFor="email" className="rotulo">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required defaultValue={estado.email} className="campo" />
      </div>
      <div>
        <label htmlFor="senha" className="rotulo">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required className="campo" />
      </div>
      {estado.erro && <p role="alert" className="rounded-lg bg-critico/8 px-3 py-2 text-[14px] font-medium text-critico-texto">{estado.erro}</p>}
      <button className="botao w-full py-2.5" disabled={pendente}>{pendente ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
