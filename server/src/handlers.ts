// As 18 ações do app, portadas do server/src/actions.ts do Muse para
// Postgres/Drizzle. Mesmas regras, mensagens e validações (zod) — só
// muda a origem do "eu": aqui é o perfil da conta logada (JWT), nunca
// um perfil único compartilhado.
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "./db.js";
import * as schema from "./schema.js";
import { seedDemo } from "./seed.js";

type ProfileRow = typeof schema.profiles.$inferSelect;
type ListingRow = typeof schema.listings.$inferSelect;
type ProposalRow = typeof schema.proposals.$inferSelect;

function verifiedFor(p: { name: string; city: string; state: string; neighborhood: string; photoData: string | null }): boolean {
  return Boolean(p.name.trim() && p.city.trim() && p.state.trim() && p.neighborhood.trim() && p.photoData);
}

async function getMe(db: Db, meId: number): Promise<ProfileRow> {
  const rows = await db.select().from(schema.profiles).where(eq(schema.profiles.id, meId)).limit(1);
  const me = rows[0];
  if (!me) throw new Error("Perfil não encontrado. Entre de novo.");
  return me;
}

const profileOut = (p: ProfileRow, meId: number, ratings: Map<number, { sum: number; count: number }>, completed: Map<number, number>) => {
  const rt = ratings.get(p.id) ?? { sum: 0, count: 0 };
  return {
    id: p.id,
    name: p.name,
    city: p.city,
    state: p.state,
    neighborhood: p.neighborhood,
    bio: p.bio,
    avatarColor: p.avatarColor,
    photoUrl: p.photoData,
    isDemo: p.isDemo,
    isMe: p.id === meId,
    basicVerified: p.basicVerified,
    trustedContactName: p.id === meId ? p.trustedContactName : "",
    destaqueInterest: p.destaqueInterest,
    ratingAvg: rt.count ? Math.round((rt.sum / rt.count) * 10) / 10 : 0,
    ratingCount: rt.count,
    completedCount: completed.get(p.id) ?? 0,
  };
};

const listingOut = (l: ListingRow) => ({
  id: l.id, profileId: l.profileId, type: l.type as "oferece" | "precisa", category: l.category,
  title: l.title, description: l.description, status: l.status as "ativo" | "pausado" | "encerrado",
  destaqueInterest: l.destaqueInterest, createdAt: l.createdAt.toISOString(),
});

const proposalOut = (p: ProposalRow) => ({
  id: p.id, fromProfileId: p.fromProfileId, toProfileId: p.toProfileId,
  offerListingId: p.offerListingId, wantListingId: p.wantListingId,
  offerText: p.offerText, wantText: p.wantText, message: p.message,
  meetPlace: p.meetPlace, meetWhen: p.meetWhen,
  safetyAck: p.safetyAck, sharedWithTrusted: p.sharedWithTrusted,
  status: p.status as "pendente" | "aceita" | "recusada" | "concluida" | "cancelada",
  createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
});

type Handler = (db: Db, meId: number, args: any) => Promise<unknown>;

async function getBootstrap(db: Db, meId: number): Promise<unknown> {
  const me = await getMe(db, meId);
  const [profileRows, listingRows, proposalRows, reviewRows, reportRows, blockRows] = await Promise.all([
    db.select().from(schema.profiles).orderBy(asc(schema.profiles.id)),
    db.select().from(schema.listings).orderBy(desc(schema.listings.id)),
    db.select().from(schema.proposals).orderBy(desc(schema.proposals.updatedAt)),
    db.select().from(schema.reviews).orderBy(desc(schema.reviews.id)),
    db.select().from(schema.reports).orderBy(desc(schema.reports.id)),
    db.select().from(schema.blocks).where(eq(schema.blocks.blockerProfileId, me.id)),
  ]);
  const myProposalIds = proposalRows.filter((p) => p.fromProfileId === me.id || p.toProfileId === me.id).map((p) => p.id);
  const messageRows = (await db.select().from(schema.messages).orderBy(asc(schema.messages.id))).filter((m) => myProposalIds.includes(m.proposalId));
  const ratings = new Map<number, { sum: number; count: number }>();
  for (const r of reviewRows) {
    const cur = ratings.get(r.targetProfileId) ?? { sum: 0, count: 0 };
    cur.sum += r.stars; cur.count += 1; ratings.set(r.targetProfileId, cur);
  }
  const completed = new Map<number, number>();
  for (const p of proposalRows) {
    if (p.status !== "concluida") continue;
    completed.set(p.fromProfileId, (completed.get(p.fromProfileId) ?? 0) + 1);
    completed.set(p.toProfileId, (completed.get(p.toProfileId) ?? 0) + 1);
  }
  const profiles = profileRows.map((p) => profileOut(p, me.id, ratings, completed));
  const meOut = profiles.find((p) => p.id === me.id);
  if (!meOut) throw new Error("Perfil não encontrado.");
  return {
    me: meOut,
    profiles,
    listings: listingRows.map(listingOut),
    proposals: proposalRows.filter((p) => p.fromProfileId === me.id || p.toProfileId === me.id).map(proposalOut),
    messages: messageRows.map((m) => ({ id: m.id, proposalId: m.proposalId, senderProfileId: m.senderProfileId, body: m.body, createdAt: m.createdAt.toISOString() })),
    reviews: reviewRows.map((r) => ({ id: r.id, proposalId: r.proposalId, reviewerProfileId: r.reviewerProfileId, targetProfileId: r.targetProfileId, stars: r.stars, comment: r.comment, createdAt: r.createdAt.toISOString() })),
    reports: reportRows.map((r) => ({ id: r.id, reporterProfileId: r.reporterProfileId, targetProfileId: r.targetProfileId, proposalId: r.proposalId, reason: r.reason, details: r.details, status: r.status as "recebida" | "em_analise" | "resolvida", moderatorNote: r.moderatorNote, createdAt: r.createdAt.toISOString() })),
    blockedIds: blockRows.map((b) => b.blockedProfileId),
  };
}

const empty = z.object({});
const ok = { ok: true as const };

export const ACTIONS: Record<string, { schema: z.ZodType<any>; handler: Handler }> = {
  getBootstrap: {
    schema: empty,
    handler: async (db, meId) => getBootstrap(db, meId),
  },
  updateMyProfile: {
    schema: z.object({
      name: z.string().trim().min(1, "Escreva seu nome.").max(60),
      city: z.string().trim().max(60),
      state: z.string().trim().max(2),
      neighborhood: z.string().trim().max(60),
      bio: z.string().trim().max(400),
      trustedContactName: z.string().trim().max(60),
    }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      await db.update(schema.profiles).set({
        name: args.name, city: args.city, state: args.state.toUpperCase(),
        neighborhood: args.neighborhood, bio: args.bio, trustedContactName: args.trustedContactName,
        basicVerified: verifiedFor({ name: args.name, city: args.city, state: args.state, neighborhood: args.neighborhood, photoData: me.photoData }),
      }).where(eq(schema.profiles.id, me.id));
      return ok;
    },
  },
  uploadMyPhoto: {
    schema: z.object({ dataBase64: z.string().min(1), mimeType: z.string() }),
    handler: async (db, meId, args) => {
      if (!["image/jpeg", "image/png", "image/webp"].includes(args.mimeType)) {
        throw new Error("Envie uma foto em JPG, PNG ou WebP.");
      }
      const me = await getMe(db, meId);
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length > 5_000_000) throw new Error("A foto é muito grande. Escolha uma de até 5 MB.");
      // Foto guardada como data URL no Postgres (sem blob store externo).
      const photoData = `data:${args.mimeType};base64,${args.dataBase64}`;
      await db.update(schema.profiles).set({
        photoData,
        basicVerified: verifiedFor({ name: me.name, city: me.city, state: me.state, neighborhood: me.neighborhood, photoData }),
      }).where(eq(schema.profiles.id, me.id));
      return ok;
    },
  },
  createListing: {
    schema: z.object({
      type: z.enum(["oferece", "precisa"]),
      category: z.string().trim().min(1).max(40),
      title: z.string().trim().min(3, "Dê um título ao anúncio.").max(80),
      description: z.string().trim().max(500),
      destaqueInterest: z.boolean().default(false),
    }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const inserted = await db.insert(schema.listings).values({
        profileId: me.id, type: args.type, category: args.category, title: args.title,
        description: args.description, status: "ativo", destaqueInterest: args.destaqueInterest,
      }).returning({ id: schema.listings.id });
      if (!inserted[0]) throw new Error("Não foi possível publicar o anúncio.");
      return { id: inserted[0].id };
    },
  },
  setListingStatus: {
    schema: z.object({ id: z.number().int().positive(), status: z.enum(["ativo", "pausado", "encerrado"]) }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.listings).where(eq(schema.listings.id, args.id)).limit(1);
      if (!rows[0] || rows[0].profileId !== me.id) throw new Error("Anúncio não encontrado.");
      await db.update(schema.listings).set({ status: args.status }).where(eq(schema.listings.id, args.id));
      return ok;
    },
  },
  setMyDestaqueInterest: {
    schema: z.object({ interested: z.boolean() }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      await db.update(schema.profiles).set({ destaqueInterest: args.interested }).where(eq(schema.profiles.id, me.id));
      return ok;
    },
  },
  setListingDestaqueInterest: {
    schema: z.object({ id: z.number().int().positive(), interested: z.boolean() }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.listings).where(eq(schema.listings.id, args.id)).limit(1);
      if (!rows[0] || rows[0].profileId !== me.id) throw new Error("Anúncio não encontrado.");
      await db.update(schema.listings).set({ destaqueInterest: args.interested }).where(eq(schema.listings.id, args.id));
      return ok;
    },
  },
  createProposal: {
    schema: z.object({
      toProfileId: z.number().int().positive(),
      offerListingId: z.number().int().positive().nullable(),
      wantListingId: z.number().int().positive().nullable(),
      offerText: z.string().trim().max(120),
      wantText: z.string().trim().max(120),
      message: z.string().trim().max(600),
      meetPlace: z.string().trim().max(120),
      meetWhen: z.string().trim().max(80),
      safetyAck: z.boolean(),
    }),
    handler: async (db, meId, args) => {
      if (!args.safetyAck) throw new Error("Confirme as dicas de segurança para propor a troca.");
      const me = await getMe(db, meId);
      if (args.toProfileId === me.id) throw new Error("Você não pode propor uma troca para você mesma.");
      const blocked = await db.select().from(schema.blocks).where(eq(schema.blocks.blockerProfileId, me.id));
      if (blocked.some((b) => b.blockedProfileId === args.toProfileId)) throw new Error("Você bloqueou essa pessoa. Desbloqueie para propor uma troca.");
      let offerText = args.offerText;
      let wantText = args.wantText;
      if (args.offerListingId) {
        const rows = await db.select().from(schema.listings).where(eq(schema.listings.id, args.offerListingId)).limit(1);
        const l = rows[0];
        if (!l || l.profileId !== me.id || l.type !== "oferece") throw new Error("Escolha um anúncio seu de algo que você oferece.");
        offerText = l.title;
      }
      if (args.wantListingId) {
        const rows = await db.select().from(schema.listings).where(eq(schema.listings.id, args.wantListingId)).limit(1);
        const l = rows[0];
        if (!l || l.profileId !== args.toProfileId) throw new Error("Anúncio da outra pessoa não encontrado.");
        wantText = l.title;
      }
      if (!offerText || !wantText) throw new Error("Diga o que você oferece e o que quer em troca.");
      const inserted = await db.insert(schema.proposals).values({
        fromProfileId: me.id, toProfileId: args.toProfileId,
        offerListingId: args.offerListingId, wantListingId: args.wantListingId,
        offerText, wantText, message: args.message, meetPlace: args.meetPlace, meetWhen: args.meetWhen,
        safetyAck: true, status: "pendente",
      }).returning({ id: schema.proposals.id });
      if (!inserted[0]) throw new Error("Não foi possível enviar a proposta.");
      if (args.message) {
        await db.insert(schema.messages).values({ proposalId: inserted[0].id, senderProfileId: me.id, body: args.message });
      }
      return { id: inserted[0].id };
    },
  },
  respondProposal: {
    schema: z.object({ id: z.number().int().positive(), accept: z.boolean(), safetyAck: z.boolean() }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.proposals).where(eq(schema.proposals.id, args.id)).limit(1);
      const p = rows[0];
      if (!p || p.toProfileId !== me.id || p.status !== "pendente") throw new Error("Proposta não encontrada ou já respondida.");
      if (args.accept && !args.safetyAck) throw new Error("Confirme as dicas de segurança para aceitar a troca.");
      await db.update(schema.proposals).set({ status: args.accept ? "aceita" : "recusada", safetyAck: args.accept ? true : p.safetyAck, updatedAt: new Date() }).where(eq(schema.proposals.id, args.id));
      return ok;
    },
  },
  setProposalStatus: {
    schema: z.object({ id: z.number().int().positive(), action: z.enum(["concluir", "cancelar"]) }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.proposals).where(eq(schema.proposals.id, args.id)).limit(1);
      const p = rows[0];
      if (!p || (p.fromProfileId !== me.id && p.toProfileId !== me.id)) throw new Error("Troca não encontrada.");
      if (args.action === "concluir") {
        if (p.status !== "aceita") throw new Error("Só uma troca aceita pode ser marcada como concluída.");
        await db.update(schema.proposals).set({ status: "concluida", updatedAt: new Date() }).where(eq(schema.proposals.id, args.id));
      } else {
        if (p.status !== "pendente" && p.status !== "aceita") throw new Error("Essa troca já foi encerrada.");
        await db.update(schema.proposals).set({ status: "cancelada", updatedAt: new Date() }).where(eq(schema.proposals.id, args.id));
      }
      return ok;
    },
  },
  markShared: {
    schema: z.object({ id: z.number().int().positive() }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.proposals).where(eq(schema.proposals.id, args.id)).limit(1);
      const p = rows[0];
      if (!p || (p.fromProfileId !== me.id && p.toProfileId !== me.id)) throw new Error("Troca não encontrada.");
      await db.update(schema.proposals).set({ sharedWithTrusted: true, updatedAt: new Date() }).where(eq(schema.proposals.id, args.id));
      return ok;
    },
  },
  sendMessage: {
    schema: z.object({ proposalId: z.number().int().positive(), body: z.string().trim().min(1, "Escreva a mensagem.").max(1000) }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.proposals).where(eq(schema.proposals.id, args.proposalId)).limit(1);
      const p = rows[0];
      if (!p || (p.fromProfileId !== me.id && p.toProfileId !== me.id)) throw new Error("Conversa não encontrada.");
      if (p.status === "recusada" || p.status === "cancelada") throw new Error("Essa troca foi encerrada; a conversa está fechada.");
      const otherId = p.fromProfileId === me.id ? p.toProfileId : p.fromProfileId;
      const blocked = await db.select().from(schema.blocks).where(eq(schema.blocks.blockerProfileId, me.id));
      if (blocked.some((b) => b.blockedProfileId === otherId)) throw new Error("Você bloqueou essa pessoa; a conversa está fechada.");
      const inserted = await db.insert(schema.messages).values({ proposalId: args.proposalId, senderProfileId: me.id, body: args.body }).returning({ id: schema.messages.id });
      if (!inserted[0]) throw new Error("Não foi possível enviar a mensagem.");
      await db.update(schema.proposals).set({ updatedAt: new Date() }).where(eq(schema.proposals.id, args.proposalId));
      return { id: inserted[0].id };
    },
  },
  createReview: {
    schema: z.object({ proposalId: z.number().int().positive(), stars: z.number().int().min(1).max(5), comment: z.string().trim().max(400) }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.proposals).where(eq(schema.proposals.id, args.proposalId)).limit(1);
      const p = rows[0];
      if (!p || (p.fromProfileId !== me.id && p.toProfileId !== me.id)) throw new Error("Troca não encontrada.");
      if (p.status !== "concluida") throw new Error("Só dá para avaliar depois que a troca é concluída.");
      const targetId = p.fromProfileId === me.id ? p.toProfileId : p.fromProfileId;
      const existing = await db.select().from(schema.reviews).where(eq(schema.reviews.proposalId, args.proposalId));
      if (existing.some((r) => r.reviewerProfileId === me.id)) throw new Error("Você já avaliou essa troca.");
      await db.insert(schema.reviews).values({ proposalId: args.proposalId, reviewerProfileId: me.id, targetProfileId: targetId, stars: args.stars, comment: args.comment });
      return ok;
    },
  },
  createReport: {
    schema: z.object({
      targetProfileId: z.number().int().positive(),
      proposalId: z.number().int().positive().nullable(),
      reason: z.string().trim().min(3, "Escolha o motivo da denúncia.").max(80),
      details: z.string().trim().max(600),
    }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      if (args.targetProfileId === me.id) throw new Error("Você não pode denunciar o seu próprio perfil.");
      await db.insert(schema.reports).values({
        reporterProfileId: me.id, targetProfileId: args.targetProfileId,
        proposalId: args.proposalId, reason: args.reason, details: args.details, status: "recebida",
      });
      return ok;
    },
  },
  updateReportStatus: {
    // Limitação conhecida (igual à versão do Muse): qualquer pessoa
    // logada pode mudar o andamento de uma denúncia. Na prática a
    // moderação é feita pela Andreia; um papel de moderadora dedicado
    // é um dos próximos passos listados no README.
    schema: z.object({ id: z.number().int().positive(), status: z.enum(["recebida", "em_analise", "resolvida"]), moderatorNote: z.string().trim().max(400) }),
    handler: async (db, meId, args) => {
      await getMe(db, meId);
      await db.update(schema.reports).set({ status: args.status, moderatorNote: args.moderatorNote }).where(eq(schema.reports.id, args.id));
      return ok;
    },
  },
  blockProfile: {
    schema: z.object({ profileId: z.number().int().positive() }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      if (args.profileId === me.id) throw new Error("Você não pode bloquear o seu próprio perfil.");
      const existing = await db.select().from(schema.blocks).where(eq(schema.blocks.blockerProfileId, me.id));
      if (!existing.some((b) => b.blockedProfileId === args.profileId)) {
        await db.insert(schema.blocks).values({ blockerProfileId: me.id, blockedProfileId: args.profileId });
      }
      return ok;
    },
  },
  unblockProfile: {
    schema: z.object({ profileId: z.number().int().positive() }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const rows = await db.select().from(schema.blocks).where(eq(schema.blocks.blockerProfileId, me.id));
      const target = rows.find((b) => b.blockedProfileId === args.profileId);
      if (target) await db.delete(schema.blocks).where(eq(schema.blocks.id, target.id));
      return ok;
    },
  },
  seedDemo: {
    schema: empty,
    handler: async (db, meId) => ({ seeded: await seedDemo(db, meId) }),
  },
  // Avaliação do app em si (diferente de createReview, que avalia uma
  // pessoa após uma troca). Uma por conta: enviar de novo atualiza a
  // avaliação existente, sem criar outra linha.
  createAppFeedback: {
    schema: z.object({
      stars: z.number().int().min(1, "Escolha de 1 a 5 estrelas.").max(5, "Escolha de 1 a 5 estrelas."),
      comment: z.string().trim().max(400, "O comentário pode ter no máximo 400 caracteres."),
    }),
    handler: async (db, meId, args) => {
      const me = await getMe(db, meId);
      const existing = await db.select().from(schema.appFeedback).where(eq(schema.appFeedback.profileId, me.id)).limit(1);
      if (existing[0]) {
        await db.update(schema.appFeedback).set({
          stars: args.stars, comment: args.comment, createdAt: new Date(),
        }).where(eq(schema.appFeedback.id, existing[0].id));
        return { ok: true as const, updated: true };
      }
      await db.insert(schema.appFeedback).values({
        profileId: me.id, stars: args.stars, comment: args.comment,
      });
      return { ok: true as const, updated: false };
    },
  },
  // Lista pública das avaliações do app, mais recentes primeiro, com o
  // nome do avaliador — nunca o e-mail. Inclui a média e a avaliação
  // de quem está logado (para preencher o formulário de edição).
  getAppFeedback: {
    schema: empty,
    handler: async (db, meId) => {
      const rows = await db.select().from(schema.appFeedback).orderBy(desc(schema.appFeedback.createdAt));
      const profileRows = await db.select().from(schema.profiles);
      const names = new Map(profileRows.map((p) => [p.id, p.name]));
      const feedback = rows.map((r) => ({
        id: r.id,
        profileId: r.profileId,
        name: names.get(r.profileId) ?? "Alguém da comunidade",
        stars: r.stars,
        comment: r.comment,
        createdAt: r.createdAt.toISOString(),
      }));
      const count = feedback.length;
      const average = count
        ? Math.round((feedback.reduce((s, f) => s + f.stars, 0) / count) * 10) / 10
        : 0;
      return {
        feedback,
        average,
        count,
        myFeedback: feedback.find((f) => f.profileId === meId) ?? null,
      };
    },
  },
};
