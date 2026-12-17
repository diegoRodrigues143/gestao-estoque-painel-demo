import { exigirUsuario } from "@/lib/sessao.ts";
import { sair } from "../login/acoes.ts";
import Navegacao from "@/componentes/navegacao.tsx";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_1fr]">
      <aside className="border-b border-linha bg-superficie lg:sticky lg:top-0 lg:h-dvh lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:block lg:py-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[.1em] text-marca">Empório Serra Azul</p>
            <p className="text-[17px] font-bold tracking-tight">Estoque</p>
          </div>
          <span className="rounded-full bg-plano px-2.5 py-1 text-[11px] font-semibold text-tinta-2 lg:mt-3 lg:inline-block">Demonstração</span>
        </div>
        <Navegacao />
        <div className="hidden px-5 pb-6 lg:absolute lg:bottom-0 lg:block lg:w-[232px]">
          <p className="text-[14px] font-semibold">{u.nome}</p>
          <p className="text-[12px] text-tinta-2">{u.papel === "admin" ? "Gestora" : "Operador"}</p>
          <form action={sair} className="mt-3"><button className="botao-sec w-full py-1.5 text-[13px]">Sair</button></form>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="flex items-center justify-end gap-3 border-b border-linha bg-superficie px-5 py-2 text-[13px] lg:hidden">
          <span className="text-tinta-2">{u.nome}</span>
          <form action={sair}><button className="font-semibold text-marca">Sair</button></form>
        </div>
        <main className="mx-auto max-w-[1200px] px-5 py-6 lg:px-10 lg:py-9">{children}</main>
      </div>
    </div>
  );
}
