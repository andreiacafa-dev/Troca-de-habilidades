// Servidor standalone do Troca de Habilidades (Node + Express + Postgres).
// - POST /api/auth/signup  {email, password, name, city, state, neighborhood}
// - POST /api/auth/login   {email, password}  -> {token, profile}
// - POST /api/actions      {action, args}     (Bearer JWT, 20 ações)
// - GET  /api/health       {ok, db}
// - demais rotas: app React (client/dist)
import path from "node:path";
import { fileURLToPath } from "node:url";
import express, { type Request, type Response } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { getDb, initDb, isDbUp } from "./db.js";
import * as schema from "./schema.js";
import { ACTIONS } from "./handlers.js";
import { authMiddleware, authRateLimit, checkPassword, hashPassword, signToken, type AuthedRequest } from "./auth.js";

const app = express();
app.use(express.json({ limit: "10mb" }));
app.disable("x-powered-by");

function errMessage(e: unknown): string {
  if (e instanceof z.ZodError) return e.issues[0]?.message ?? "Dados inválidos.";
  return e instanceof Error ? e.message : "Algo não deu certo. Tente de novo.";
}

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ ok: true, db: isDbUp() ? "up" : "down" });
});

const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(100),
  name: z.string().trim().min(1, "Escreva seu nome.").max(60),
  city: z.string().trim().max(60).default(""),
  state: z.string().trim().max(2).default(""),
  neighborhood: z.string().trim().max(60).default(""),
});

app.post("/api/auth/signup", authRateLimit, async (req: Request, res: Response) => {
  try {
    if (!isDbUp()) { res.status(503).json({ error: "Banco de dados indisponível no momento. Tente de novo em instantes." }); return; }
    const args = signupSchema.parse(req.body ?? {});
    const db = getDb();
    const existing = await db.select().from(schema.accounts).where(eq(schema.accounts.email, args.email)).limit(1);
    if (existing[0]) { res.status(400).json({ error: "Já existe uma conta com esse e-mail. Entre com sua senha." }); return; }
    const inserted = await db.insert(schema.profiles).values({
      name: args.name, city: args.city, state: args.state.toUpperCase(),
      neighborhood: args.neighborhood, bio: "", avatarColor: "#0B5D4E",
    }).returning();
    const profile = inserted[0];
    if (!profile) throw new Error("Não foi possível criar seu perfil.");
    const passwordHash = await hashPassword(args.password);
    const account = await db.insert(schema.accounts).values({ email: args.email, passwordHash, profileId: profile.id }).returning({ id: schema.accounts.id });
    if (!account[0]) throw new Error("Não foi possível criar sua conta.");
    await db.update(schema.profiles).set({ accountId: account[0].id }).where(eq(schema.profiles.id, profile.id));
    res.status(201).json({ token: signToken(account[0].id, profile.id), profile: { id: profile.id, name: profile.name, email: args.email } });
  } catch (e) {
    res.status(400).json({ error: errMessage(e) });
  }
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Informe um e-mail válido."),
  password: z.string().min(1, "Informe sua senha."),
});

app.post("/api/auth/login", authRateLimit, async (req: Request, res: Response) => {
  try {
    if (!isDbUp()) { res.status(503).json({ error: "Banco de dados indisponível no momento. Tente de novo em instantes." }); return; }
    const args = loginSchema.parse(req.body ?? {});
    const db = getDb();
    const rows = await db.select().from(schema.accounts).where(eq(schema.accounts.email, args.email)).limit(1);
    const account = rows[0];
    if (!account || !(await checkPassword(args.password, account.passwordHash))) {
      res.status(401).json({ error: "E-mail ou senha incorretos." });
      return;
    }
    const profiles = await db.select().from(schema.profiles).where(eq(schema.profiles.id, account.profileId)).limit(1);
    const profile = profiles[0];
    if (!profile) { res.status(401).json({ error: "Perfil não encontrado. Entre de novo." }); return; }
    res.json({ token: signToken(account.id, profile.id), profile: { id: profile.id, name: profile.name, email: account.email } });
  } catch (e) {
    res.status(400).json({ error: errMessage(e) });
  }
});

app.post("/api/actions", authMiddleware, async (req: AuthedRequest, res: Response) => {
  try {
    if (!isDbUp()) { res.status(503).json({ error: "Banco de dados indisponível no momento. Tente de novo em instantes." }); return; }
    const { action, args } = (req.body ?? {}) as { action?: string; args?: unknown };
    const def = action ? ACTIONS[action] : undefined;
    if (!def) { res.status(400).json({ error: "Ação desconhecida." }); return; }
    const parsed = def.schema.parse(args ?? {});
    const db = getDb();
    const result = await def.handler(db, req.profileId!, parsed);
    res.json(result);
  } catch (e) {
    res.status(400).json({ error: errMessage(e) });
  }
});

// App React (build de produção em client/dist).
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const distDir = path.join(root, "client", "dist");
app.use(express.static(distDir, { maxAge: "1h" }));
app.get("*", (_req: Request, res: Response) => {
  res.sendFile(path.join(distDir, "index.html"));
});

const PORT = Number(process.env.PORT ?? 3000);
await initDb();
app.listen(PORT, () => {
  console.log(`[server] Troca de Habilidades no ar na porta ${PORT} (banco: ${isDbUp() ? "ok" : "indisponível — veja o log acima"}).`);
});
