// Autenticação mínima por e-mail + senha.
//
// Por que login próprio, e não "entrar sem conta"? Na versão do Muse
// existia um único perfil "eu" (ensureMe) compartilhado por todo mundo
// que abria o app. Na versão pública isso seria inseguro: qualquer
// visitante editaria o perfil da Andreia e veria as conversas dela.
// Por isso cada pessoa cria uma conta (e-mail + senha, hash bcrypt) e
// ganha o seu próprio perfil; o token JWT (7 dias) identifica quem
// está falando em cada requisição. Não há login social nem recuperação
// de senha por e-mail nesta v1 — a senha é definida no cadastro e,
// se esquecida, só a dona do app pode redefinir direto no banco.
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { NextFunction, Request, Response } from "express";

export interface AuthedRequest extends Request {
  accountId?: number;
  profileId?: number;
}

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.warn("[auth] JWT_SECRET não configurado — usando segredo padrão de desenvolvimento. No Render, configure JWT_SECRET com uma frase longa e aleatória.");
}
const SECRET = JWT_SECRET ?? "troca-dev-secret-mude-no-render";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function checkPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signToken(accountId: number, profileId: number): string {
  return jwt.sign({ accountId, profileId }, SECRET, { expiresIn: "7d" });
}

export function authMiddleware(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    res.status(401).json({ error: "Faça login para continuar." });
    return;
  }
  try {
    const payload = jwt.verify(token, SECRET) as { accountId: number; profileId: number };
    req.accountId = payload.accountId;
    req.profileId = payload.profileId;
    next();
  } catch {
    res.status(401).json({ error: "Sua sessão expirou. Entre de novo." });
  }
}

// Limite simples em memória contra força bruta no login/cadastro.
const hits = new Map<string, { count: number; resetAt: number }>();
export function authRateLimit(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip ?? "unknown";
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now > entry.resetAt) {
    hits.set(key, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > 20) {
    res.status(429).json({ error: "Muitas tentativas. Aguarde um minuto e tente de novo." });
    return;
  }
  next();
}
