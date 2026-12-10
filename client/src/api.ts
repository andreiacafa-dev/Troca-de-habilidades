// Cliente RPC da versão pública: POST /api/actions {action, args}
// com o token JWT (localStorage) no cabeçalho Authorization.
// As 20 ações e os tipos de resposta são os mesmos da versão do Muse.
const TOKEN_KEY = "troca_token";

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}
export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}
export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function call<T>(path: string, body: unknown, auth: boolean): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) clearToken();
    throw new Error(typeof data?.error === "string" ? data.error : "Algo não deu certo. Tente de novo.");
  }
  return data as T;
}

export interface Profile {
  id: number; name: string; city: string; state: string; neighborhood: string;
  bio: string; avatarColor: string; photoUrl: string | null;
  isDemo: boolean; isMe: boolean; basicVerified: boolean;
  trustedContactName: string; destaqueInterest: boolean;
  ratingAvg: number; ratingCount: number; completedCount: number;
}
export interface Listing {
  id: number; profileId: number; type: "oferece" | "precisa"; category: string;
  title: string; description: string; status: "ativo" | "pausado" | "encerrado";
  destaqueInterest: boolean; createdAt: string;
}
export interface Proposal {
  id: number; fromProfileId: number; toProfileId: number;
  offerListingId: number | null; wantListingId: number | null;
  offerText: string; wantText: string; message: string; meetPlace: string; meetWhen: string;
  safetyAck: boolean; sharedWithTrusted: boolean;
  status: "pendente" | "aceita" | "recusada" | "concluida" | "cancelada";
  createdAt: string; updatedAt: string;
}
export interface ChatMessage { id: number; proposalId: number; senderProfileId: number; body: string; createdAt: string; }
export interface Review { id: number; proposalId: number; reviewerProfileId: number; targetProfileId: number; stars: number; comment: string; createdAt: string; }
export interface Report { id: number; reporterProfileId: number; targetProfileId: number; proposalId: number | null; reason: string; details: string; status: "recebida" | "em_analise" | "resolvida"; moderatorNote: string; createdAt: string; }
// Avaliação do app em si (não é avaliação de pessoa — essa é Review).
// Só o nome do avaliador é exposto, nunca o e-mail.
export interface AppFeedback { id: number; profileId: number; name: string; stars: number; comment: string; createdAt: string; }
export interface AppFeedbackList { feedback: AppFeedback[]; average: number; count: number; myFeedback: AppFeedback | null; }

export interface Bootstrap {
  me: Profile; profiles: Profile[]; listings: Listing[]; proposals: Proposal[];
  messages: ChatMessage[]; reviews: Review[]; reports: Report[]; blockedIds: number[];
}

type ActionMap = {
  getBootstrap: { args: Record<string, never>; res: Bootstrap };
  updateMyProfile: { args: { name: string; city: string; state: string; neighborhood: string; bio: string; trustedContactName: string }; res: { ok: true } };
  uploadMyPhoto: { args: { dataBase64: string; mimeType: string }; res: { ok: true } };
  createListing: { args: { type: "oferece" | "precisa"; category: string; title: string; description: string; destaqueInterest?: boolean }; res: { id: number } };
  setListingStatus: { args: { id: number; status: "ativo" | "pausado" | "encerrado" }; res: { ok: true } };
  setMyDestaqueInterest: { args: { interested: boolean }; res: { ok: true } };
  setListingDestaqueInterest: { args: { id: number; interested: boolean }; res: { ok: true } };
  createProposal: { args: { toProfileId: number; offerListingId: number | null; wantListingId: number | null; offerText: string; wantText: string; message: string; meetPlace: string; meetWhen: string; safetyAck: boolean }; res: { id: number } };
  respondProposal: { args: { id: number; accept: boolean; safetyAck: boolean }; res: { ok: true } };
  setProposalStatus: { args: { id: number; action: "concluir" | "cancelar" }; res: { ok: true } };
  markShared: { args: { id: number }; res: { ok: true } };
  sendMessage: { args: { proposalId: number; body: string }; res: { id: number } };
  createReview: { args: { proposalId: number; stars: number; comment: string }; res: { ok: true } };
  createReport: { args: { targetProfileId: number; proposalId: number | null; reason: string; details: string }; res: { ok: true } };
  updateReportStatus: { args: { id: number; status: "recebida" | "em_analise" | "resolvida"; moderatorNote: string }; res: { ok: true } };
  blockProfile: { args: { profileId: number }; res: { ok: true } };
  unblockProfile: { args: { profileId: number }; res: { ok: true } };
  seedDemo: { args: Record<string, never>; res: { seeded: boolean } };
  createAppFeedback: { args: { stars: number; comment: string }; res: { ok: true; updated: boolean } };
  getAppFeedback: { args: Record<string, never>; res: AppFeedbackList };
};

export type Api = {
  [K in keyof ActionMap]: (args: ActionMap[K]["args"]) => Promise<ActionMap[K]["res"]>;
};
export type ApiResponse<T, K extends keyof T> = T[K] extends (args: any) => Promise<infer R> ? R : never;
export type ApiRequest<T, K extends keyof T> = T[K] extends (args: infer A) => any ? A : never;

export const api: Api = new Proxy({} as Api, {
  get(_t, action: string) {
    return (args: unknown) => call("/api/actions", { action, args: args ?? {} }, true);
  },
});

export interface AuthResult { token: string; profile: { id: number; name: string; email: string } }

export async function authSignup(input: { email: string; password: string; name: string; city: string; state: string; neighborhood: string }): Promise<AuthResult> {
  const r = await call<AuthResult>("/api/auth/signup", input, false);
  setToken(r.token);
  return r;
}
export async function authLogin(input: { email: string; password: string }): Promise<AuthResult> {
  const r = await call<AuthResult>("/api/auth/login", input, false);
  setToken(r.token);
  return r;
}
