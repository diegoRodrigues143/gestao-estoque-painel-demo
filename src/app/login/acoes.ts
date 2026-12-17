"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { autenticar, encerrarSessao } from "@/lib/auth.ts";
import { COOKIE } from "@/lib/sessao.ts";

export type EstadoLogin = { erro?: string; email?: string };

export async function entrar(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get("email") || "");
  const r = autenticar(email, String(form.get("senha") || ""));
  if (!r.ok) {
    return {
      email,
      erro: r.motivo === "bloqueado"
        ? "Muitas tentativas. Aguarde 15 minutos e tente de novo."
        : "E-mail ou senha incorretos.",
    };
  }
  (await cookies()).set(COOKIE, r.token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.COOKIE_INSEGURO !== "1",
    path: "/", maxAge: 12 * 3600,
  });
  redirect("/");
}

export async function sair() {
  const c = await cookies();
  encerrarSessao(c.get(COOKIE)?.value);
  c.delete(COOKIE);
  redirect("/login");
}
