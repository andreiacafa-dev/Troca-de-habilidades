// Aplica migrations/001_init.sql no banco indicado por DATABASE_URL.
// Uso: DATABASE_URL="..." npm run migrate
import { readFileSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Defina DATABASE_URL antes de rodar a migração.");
  process.exit(1);
}
const pool = new pg.Pool({ connectionString: url, ssl: { rejectUnauthorized: false } });
try {
  const sql = readFileSync(new URL("../migrations/001_init.sql", import.meta.url), "utf-8");
  await pool.query(sql);
  console.log("Migração aplicada com sucesso.");
} finally {
  await pool.end();
}
