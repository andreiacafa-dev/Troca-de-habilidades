// Conexão Postgres (Neon) via Drizzle + node-postgres.
// DATABASE_URL vem do Neon (nunca vai para o Git nem para o chat).
// Na inicialização o servidor roda migrations/001_init.sql (CREATE TABLE
// IF NOT EXISTS) e, se o banco estiver fora do ar, continua no ar
// respondendo /api/health com db:"down" e 503 nas rotas de dados —
// assim o erro fica visível em vez de o serviço cair em loop.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema.js";

export type Db = NodePgDatabase<typeof schema>;

let pool: pg.Pool | null = null;
let db: Db | null = null;
let dbUp = false;

export function isDbUp(): boolean {
  return dbUp;
}

export function getDb(): Db {
  if (!db) throw new Error("Banco de dados indisponível no momento. Tente de novo em instantes.");
  return db;
}

export async function initDb(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("[db] DATABASE_URL não configurada. Configure a variável de ambiente com o endereço do Neon (sem colar a senha em lugar público).");
    return;
  }
  if (url.startsWith("pglite://")) {
    // Somente para testes locais: Postgres real em WASM (PGlite).
    // Nunca use em produção — os dados somem quando o processo para.
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle: drizzlePglite } = await import("drizzle-orm/pglite");
    const client = new PGlite();
    const migPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "migrations", "001_init.sql");
    await client.exec(readFileSync(migPath, "utf-8"));
    db = drizzlePglite(client, { schema }) as unknown as Db;
    dbUp = true;
    console.log("[db] Banco em memória (PGlite) pronto — SOMENTE PARA TESTE.");
    return;
  }
  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      pool = new pg.Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 5 });
      db = drizzle(pool, { schema });
      const migPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "migrations", "001_init.sql");
      const sql = readFileSync(migPath, "utf-8");
      await pool.query(sql);
      await pool.query("SELECT 1");
      dbUp = true;
      console.log("[db] Conectado ao Postgres e tabelas conferidas.");
      return;
    } catch (err) {
      console.error(`[db] Tentativa ${attempt}/${maxAttempts} falhou:`, err instanceof Error ? err.message : err);
      try { await pool?.end(); } catch { /* ignore */ }
      pool = null;
      db = null;
      if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  console.error("[db] Não foi possível conectar ao banco. O servidor continua no ar, mas as rotas de dados vão responder 503.");
}
