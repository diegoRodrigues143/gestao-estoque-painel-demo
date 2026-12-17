// Conexão única com o SQLite embutido no Node (node:sqlite): sem módulo nativo para compilar.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { popularDemo } from "./demo.ts";

// Versão online (Vercel ou DEMO_EFEMERO=1): o banco fica na pasta temporária e é recriado com os dados fictícios
// sempre que o servidor inicia. Nada do que o visitante muda é permanente.
export const DEMO_EFEMERO = process.env.DEMO_EFEMERO === "1" || Boolean(process.env.VERCEL);
if (DEMO_EFEMERO && !process.env.TZ) process.env.TZ = "America/Sao_Paulo";

const ESQUEMA = `
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('admin','operador')),
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  expira_em TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  unidade TEXT NOT NULL DEFAULT 'un',
  custo_centavos INTEGER NOT NULL CHECK (custo_centavos >= 0),
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0),
  estoque_minimo INTEGER NOT NULL DEFAULT 0 CHECK (estoque_minimo >= 0),
  estoque INTEGER NOT NULL DEFAULT 0 CHECK (estoque >= 0),
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS movimentacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada','saida','ajuste')),
  quantidade INTEGER NOT NULL CHECK (quantidade <> 0),
  valor_unit_centavos INTEGER NOT NULL CHECK (valor_unit_centavos >= 0),
  observacao TEXT,
  usuario_id INTEGER REFERENCES usuarios(id),
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_mov_data ON movimentacoes(data);
CREATE INDEX IF NOT EXISTS ix_mov_produto ON movimentacoes(produto_id);
`;

let conexao: DatabaseSync | null = null;

export function caminhoBanco(): string {
  // Caminho fixo numa subpasta (o build do Next rastreia arquivos a partir daqui); DB_PATH troca o banco nos testes.
  if (process.env.DB_PATH) return process.env.DB_PATH;
  return DEMO_EFEMERO ? join(tmpdir(), "estoque-demo.db") : join(process.cwd(), "dados", "estoque.db");
}

export function db(): DatabaseSync {
  if (!conexao) {
    const arq = caminhoBanco();
    mkdirSync(dirname(arq), { recursive: true });
    conexao = new DatabaseSync(arq);
    conexao.exec(ESQUEMA);
    const vazio = (conexao.prepare("SELECT COUNT(*) n FROM usuarios").get() as { n: number }).n === 0;
    if (DEMO_EFEMERO && vazio) popularDemo();
  }
  return conexao;
}

/** Executa fn numa transação; desfaz tudo se algo lançar erro. */
export function transacao<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}

/** Só para testes: fecha e esquece a conexão. */
export function fecharBanco() {
  conexao?.close();
  conexao = null;
}
