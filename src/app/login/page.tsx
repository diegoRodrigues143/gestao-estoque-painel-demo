import { redirect } from "next/navigation";
import { usuarioAtual } from "@/lib/sessao.ts";
import FormLogin from "./form-login.tsx";
import { DEMO_EFEMERO } from "@/lib/db.ts";

export const metadata = { title: "Entrar" };

export default async function Login() {
  if (await usuarioAtual()) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-8">
          <p className="text-[13px] font-semibold uppercase tracking-[.08em] text-marca">Empório Serra Azul</p>
          <h1 className="mt-1 text-[28px] font-bold tracking-tight">Controle de estoque</h1>
          <p className="mt-2 text-[15px] text-tinta-2">Entre para ver o painel, os produtos e as movimentações.</p>
        </div>
        <FormLogin />
        <div className="mt-6 rounded-xl border border-dashed border-linha bg-white/60 p-4 text-[13px] text-tinta-2">
          <p className="font-semibold text-tinta">Demonstração com empresa fictícia</p>
          <p className="mt-1">Gestora: <code>admin@demo.local</code> · Operador: <code>operador@demo.local</code><br />Senha das duas contas: <code>Demo@2026</code></p>
          {DEMO_EFEMERO && <p className="mt-2">Versão online: os dados voltam ao estado inicial de tempos em tempos. Não digite dados reais.</p>}
        </div>
      </div>
    </main>
  );
}
