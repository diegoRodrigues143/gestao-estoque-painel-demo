import Link from "next/link";
import { categorias } from "@/lib/dados.ts";
import { exigirUsuario } from "@/lib/sessao.ts";
import FormProduto from "@/componentes/form-produto.tsx";

export const metadata = { title: "Novo produto" };

export default async function NovoProduto() {
  const u = await exigirUsuario();
  return (
    <div className="space-y-5">
      <Link href="/produtos" className="text-[13px] font-semibold text-marca hover:underline">← Produtos</Link>
      <h1 className="text-[26px] font-bold tracking-tight">Novo produto</h1>
      {u.papel === "admin"
        ? <FormProduto categorias={categorias()} />
        : <p className="cartao p-5 text-[14px]">Só a gestão pode cadastrar produtos. Peça a uma pessoa com perfil de gestora.</p>}
    </div>
  );
}
