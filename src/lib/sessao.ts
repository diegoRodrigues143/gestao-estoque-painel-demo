// Ponte entre a autenticação e os cookies do Next.
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { usuarioDaSessao, type Usuario } from "./auth.ts";

export const COOKIE = "sessao";

export async function usuarioAtual(): Promise<Usuario | null> {
  return usuarioDaSessao((await cookies()).get(COOKIE)?.value);
}

/** Use no topo de páginas e ações protegidas. */
export async function exigirUsuario(papel?: Usuario["papel"]): Promise<Usuario> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  if (papel && u.papel !== papel) throw new Error("Sem permissão para esta ação.");
  return u;
}
