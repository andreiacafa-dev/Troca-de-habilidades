CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  account_id INTEGER UNIQUE,
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  neighborhood TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  avatar_color TEXT NOT NULL DEFAULT '#0B5D4E',
  photo_data TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  basic_verified BOOLEAN NOT NULL DEFAULT FALSE,
  trusted_contact_name TEXT NOT NULL DEFAULT '',
  destaque_interest BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  profile_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS listings (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL,
  type TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ativo',
  destaque_interest BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS proposals (
  id SERIAL PRIMARY KEY,
  from_profile_id INTEGER NOT NULL,
  to_profile_id INTEGER NOT NULL,
  offer_listing_id INTEGER,
  want_listing_id INTEGER,
  offer_text TEXT NOT NULL DEFAULT '',
  want_text TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  meet_place TEXT NOT NULL DEFAULT '',
  meet_when TEXT NOT NULL DEFAULT '',
  safety_ack BOOLEAN NOT NULL DEFAULT FALSE,
  shared_with_trusted BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pendente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  proposal_id INTEGER NOT NULL,
  sender_profile_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  proposal_id INTEGER NOT NULL,
  reviewer_profile_id INTEGER NOT NULL,
  target_profile_id INTEGER NOT NULL,
  stars INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id SERIAL PRIMARY KEY,
  reporter_profile_id INTEGER NOT NULL,
  target_profile_id INTEGER NOT NULL,
  proposal_id INTEGER,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'recebida',
  moderator_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blocks (
  id SERIAL PRIMARY KEY,
  blocker_profile_id INTEGER NOT NULL,
  blocked_profile_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Avaliação do app em si (não confundir com `reviews`, que são
-- avaliações de pessoa para pessoa após uma troca concluída).
-- Uma avaliação por perfil: profile_id é UNIQUE e o envio repetido
-- atualiza a avaliação existente em vez de criar outra linha.
CREATE TABLE IF NOT EXISTS app_feedback (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL UNIQUE,
  stars INTEGER NOT NULL,
  comment TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_feedback_created ON app_feedback (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_listings_profile ON listings (profile_id);
CREATE INDEX IF NOT EXISTS idx_proposals_from ON proposals (from_profile_id);
CREATE INDEX IF NOT EXISTS idx_proposals_to ON proposals (to_profile_id);
CREATE INDEX IF NOT EXISTS idx_messages_proposal ON messages (proposal_id);
CREATE INDEX IF NOT EXISTS idx_reviews_target ON reviews (target_profile_id);
CREATE INDEX IF NOT EXISTS idx_profiles_demo ON profiles (is_demo);
