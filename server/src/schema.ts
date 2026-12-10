// Esquema Postgres (Drizzle pg-core) — tradução 1:1 do esquema SQLite
// original, mais a tabela `accounts` (login) e a coluna `photo_data`
// (foto guardada como data URL, sem depender de blob store externo).
import { boolean, integer, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core";

export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  accountId: integer("account_id").unique(),
  name: text("name").notNull(),
  city: text("city").notNull().default(""),
  state: text("state").notNull().default(""),
  neighborhood: text("neighborhood").notNull().default(""),
  bio: text("bio").notNull().default(""),
  avatarColor: text("avatar_color").notNull().default("#0B5D4E"),
  // Foto do perfil como data URL (data:image/...;base64,...), até ~5 MB.
  // Substitui o ctx.blobs do Muse, que não existe fora dele.
  photoData: text("photo_data"),
  isDemo: boolean("is_demo").notNull().default(false),
  basicVerified: boolean("basic_verified").notNull().default(false),
  trustedContactName: text("trusted_contact_name").notNull().default(""),
  destaqueInterest: boolean("destaque_interest").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  // Hash bcrypt da senha — a senha em texto nunca é guardada.
  passwordHash: text("password_hash").notNull(),
  profileId: integer("profile_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const listings = pgTable("listings", {
  id: serial("id").primaryKey(),
  profileId: integer("profile_id").notNull(),
  type: text("type").notNull(), // "oferece" | "precisa"
  category: text("category").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("ativo"), // ativo | pausado | encerrado
  destaqueInterest: boolean("destaque_interest").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const proposals = pgTable("proposals", {
  id: serial("id").primaryKey(),
  fromProfileId: integer("from_profile_id").notNull(),
  toProfileId: integer("to_profile_id").notNull(),
  offerListingId: integer("offer_listing_id"),
  wantListingId: integer("want_listing_id"),
  offerText: text("offer_text").notNull().default(""),
  wantText: text("want_text").notNull().default(""),
  message: text("message").notNull().default(""),
  meetPlace: text("meet_place").notNull().default(""),
  meetWhen: text("meet_when").notNull().default(""),
  safetyAck: boolean("safety_ack").notNull().default(false),
  sharedWithTrusted: boolean("shared_with_trusted").notNull().default(false),
  status: text("status").notNull().default("pendente"), // pendente | aceita | recusada | concluida | cancelada
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  proposalId: integer("proposal_id").notNull(),
  senderProfileId: integer("sender_profile_id").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviews = pgTable("reviews", {
  id: serial("id").primaryKey(),
  proposalId: integer("proposal_id").notNull(),
  reviewerProfileId: integer("reviewer_profile_id").notNull(),
  targetProfileId: integer("target_profile_id").notNull(),
  stars: integer("stars").notNull(),
  comment: text("comment").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterProfileId: integer("reporter_profile_id").notNull(),
  targetProfileId: integer("target_profile_id").notNull(),
  proposalId: integer("proposal_id"),
  reason: text("reason").notNull(),
  details: text("details").notNull().default(""),
  status: text("status").notNull().default("recebida"), // recebida | em_analise | resolvida
  moderatorNote: text("moderator_note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const blocks = pgTable("blocks", {
  id: serial("id").primaryKey(),
  blockerProfileId: integer("blocker_profile_id").notNull(),
  blockedProfileId: integer("blocked_profile_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Avaliação do app em si (não é avaliação de pessoa — essa é `reviews`).
// Uma avaliação por perfil: profile_id é único e um novo envio atualiza
// a avaliação existente. Só o nome do avaliador é exposto (nunca o e-mail).
export const appFeedback = pgTable(
  "app_feedback",
  {
    id: serial("id").primaryKey(),
    profileId: integer("profile_id").notNull(),
    stars: integer("stars").notNull(), // 1 a 5
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("app_feedback_profile_unique").on(t.profileId)],
);
