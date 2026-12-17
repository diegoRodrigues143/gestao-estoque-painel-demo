"use server";
// Toda ação confere a sessão de novo no servidor (o menu escondido na tela não é segurança).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/sessao.ts";
import { validarProduto, validarMovimento, type Erros } from "@/lib/validacao.ts";
import { criarProduto, atualizarProduto, excluirProduto, reativarProduto, registrarMovimento, ErroNegocio } from "@/lib/dados.ts";

export type EstadoForm = { erros?: Erros; erro?: string; ok?: string; valores?: Record<string, string> };

const valores = (f: FormData) => Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)]));

const SEM_PERMISSAO = "Sem permissão: só a gestão pode alterar produtos.";

export async function salvarProduto(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  // Checagem no servidor: mesmo que alguém reative o formulário no navegador, o operador não grava.
  if ((await exigirUsuario()).papel !== "admin") return { erro: SEM_PERMISSAO };
  const v = valores(form);
  const { dados, erros } = validarProduto(v);
  if (!dados) return { erros, valores: v };
  let id = Number(v.id) || 0;
  try {
    if (id) atualizarProduto(id, dados);
    else id = criarProduto(dados);
  } catch (e) {
    if (e instanceof ErroNegocio) return { erro: e.message, valores: v };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/produtos/${id}?salvo=1`);
}

export async function excluir(form: FormData) {
  await exigirUsuario("admin");
  const r = excluirProduto(Number(form.get("id")));
  revalidatePath("/", "layout");
  redirect(`/produtos?aviso=${r}`);
}

export async function reativar(form: FormData) {
  await exigirUsuario("admin");
  const id = Number(form.get("id"));
  reativarProduto(id);
  revalidatePath("/", "layout");
  redirect(`/produtos/${id}`);
}

export async function movimentar(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirUsuario();
  const v = valores(form);
  const { dados, erros } = validarMovimento(v);
  if (!dados) return { erros, valores: v };
  try {
    const r = registrarMovimento(dados, u.id);
    revalidatePath("/", "layout");
    const verbo = dados.tipo === "entrada" ? "Entrada" : dados.tipo === "saida" ? "Saída" : "Ajuste";
    return { ok: `${verbo} registrada. Estoque atual: ${r.estoque}.`, valores: { produto_id: v.produto_id, tipo: v.tipo } };
  } catch (e) {
    if (e instanceof ErroNegocio) return { erro: e.message, valores: v };
    throw e;
  }
}
