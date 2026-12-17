// Autenticação sem dependências: senha com scrypt + sal, sessão com token aleatório
// (no banco fica só o hash SHA-256 do token; vazar o banco não entrega sessões válidas).
import { scryptSync, randomBytes, timingSafeEqual, createHash, createHmac } from "node:crypto";
import { db, DEMO_EFEMERO } from "./db.ts";

const SESSAO_HORAS = 12;
const MAX_TENTATIVAS = 5;
const JANELA_MS = 15 * 60 * 1000;

export type Usuario = { id: number; nome: string; email: string; papel: "admin" | "operador" };

export function gerarHash(senha: string): string {
  const sal = randomBytes(16);
  const h = scryptSync(senha, sal, 64);
  return `scrypt$${sal.toString("hex")}$${h.toString("hex")}`;
}

export function conferirSenha(senha: string, guardado: string): boolean {
  const [alg, salHex, hHex] = guardado.split("$");
  if (alg !== "scrypt" || !salHex || !hHex) return false;
  const esperado = Buffer.from(hHex, "hex");
  const obtido = scryptSync(senha, Buffer.from(salHex, "hex"), esperado.length);
  return timingSafeEqual(esperado, obtido);
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

// Versão online (Vercel): cada instância tem o próprio banco temporário, então a sessão não pode ficar no banco.
// Ela vai num cookie assinado (HMAC). Defina SESSAO_SEGREDO na Vercel; sem ele vale um segredo fixo, aceitável só
// porque as contas da demonstração são públicas. Fora do modo demo a sessão continua no banco (pode ser revogada).
const SEGREDO = process.env.SESSAO_SEGREDO || "editai-demo-estoque-contas-publicas";
const assinar = (corpo: string) => createHmac("sha256", SEGREDO).update(corpo).digest("base64url");
function tokenAssinado(usuarioId: number, expiraMs: number): string {
  const corpo = Buffer.from(JSON.stringify({ u: usuarioId, x: expiraMs })).toString("base64url");
  return `${corpo}.${assinar(corpo)}`;
}
function lerTokenAssinado(token: string): number | null {
  const [corpo, assinatura] = token.split(".");
  if (!corpo || !assinatura) return null;
  const a = Buffer.from(assinatura), b = Buffer.from(assinar(corpo));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const { u, x } = JSON.parse(Buffer.from(corpo, "base64url").toString());
    return Number.isInteger(u) && typeof x === "number" && x > Date.now() ? u : null;
  } catch { return null; }
}

// Limite simples de tentativas por e-mail (em memória; num servidor com várias instâncias iria para o banco/Redis).
const falhas = new Map<string, number[]>();
export function bloqueado(email: string, agora = Date.now()): boolean {
  const lista = (falhas.get(email) || []).filter((t) => agora - t < JANELA_MS);
  falhas.set(email, lista);
  return lista.length >= MAX_TENTATIVAS;
}
function registrarFalha(email: string) {
  falhas.set(email, [...(falhas.get(email) || []), Date.now()]);
}

export type ResultadoLogin = { ok: true; token: string; usuario: Usuario } | { ok: false; motivo: "invalido" | "bloqueado" };

export function autenticar(emailBruto: string, senha: string): ResultadoLogin {
  const email = String(emailBruto || "").trim().toLowerCase();
  if (bloqueado(email)) return { ok: false, motivo: "bloqueado" };
  const u = db().prepare("SELECT id, nome, email, papel, senha_hash FROM usuarios WHERE email = ?").get(email) as
    (Usuario & { senha_hash: string }) | undefined;
  // Mesmo custo com ou sem usuário, para não revelar quais e-mails existem.
  const ok = conferirSenha(String(senha || ""), u?.senha_hash || "scrypt$00$" + "00".repeat(64));
  if (!u || !ok) { registrarFalha(email); return { ok: false, motivo: "invalido" }; }
  falhas.delete(email);
  if (DEMO_EFEMERO) {
    const token = tokenAssinado(u.id, Date.now() + SESSAO_HORAS * 3600e3);
    return { ok: true, token, usuario: { id: u.id, nome: u.nome, email: u.email, papel: u.papel } };
  }
  const token = randomBytes(32).toString("base64url");
  const expira = new Date(Date.now() + SESSAO_HORAS * 3600e3).toISOString();
  db().prepare("DELETE FROM sessoes WHERE expira_em < ?").run(new Date().toISOString());
  db().prepare("INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)").run(hashToken(token), u.id, expira);
  return { ok: true, token, usuario: { id: u.id, nome: u.nome, email: u.email, papel: u.papel } };
}

export function usuarioDaSessao(token: string | undefined): Usuario | null {
  if (!token) return null;
  if (DEMO_EFEMERO) {
    const id = lerTokenAssinado(token);
    const u = id === null ? undefined : db().prepare("SELECT id, nome, email, papel FROM usuarios WHERE id = ?").get(id) as Usuario | undefined;
    return u ? { ...u } : null;
  }
  const r = db().prepare(`SELECT u.id, u.nome, u.email, u.papel FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.token_hash = ? AND s.expira_em > ?`).get(hashToken(token), new Date().toISOString()) as Usuario | undefined;
  return r ? { ...r } : null;
}

export function encerrarSessao(token: string | undefined) {
  if (token && !DEMO_EFEMERO) db().prepare("DELETE FROM sessoes WHERE token_hash = ?").run(hashToken(token));
}

export function criarUsuario(nome: string, email: string, senha: string, papel: Usuario["papel"]) {
  return db().prepare("INSERT INTO usuarios (nome, email, senha_hash, papel) VALUES (?, ?, ?, ?)")
    .run(nome, email.toLowerCase(), gerarHash(senha), papel);
}
