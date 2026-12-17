"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/", rotulo: "Painel" },
  { href: "/produtos", rotulo: "Produtos" },
  { href: "/movimentacoes", rotulo: "Movimentações" },
];

export default function Navegacao() {
  const atual = usePathname();
  return (
    <nav aria-label="Principal" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0">
      {ITENS.map((i) => {
        const ativo = i.href === "/" ? atual === "/" : atual.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={ativo ? "page" : undefined}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-[14px] font-medium transition ${ativo ? "bg-marca text-white" : "text-tinta-2 hover:bg-plano hover:text-tinta"}`}>
            {i.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
