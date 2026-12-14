CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,               -- Google account id (sub)
  email TEXT NOT NULL,
  name TEXT,
  picture TEXT,
  refresh_token_enc TEXT,            -- AES-GCM encrypted Google refresh token
  plan TEXT NOT NULL DEFAULT 'trial',-- trial | active | disabled
  trial_ends TEXT NOT NULL,
  paid_until TEXT,
  site TEXT,                         -- chosen Search Console property
  about TEXT,                        -- one line about the business, used in prompts
  per_week INTEGER NOT NULL DEFAULT 2,
  tone TEXT NOT NULL DEFAULT 'friendly',
  words INTEGER NOT NULL DEFAULT 1200,
  wp_url TEXT,
  wp_user TEXT,
  wp_pass_enc TEXT,                  -- AES-GCM encrypted WordPress application password
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  site TEXT NOT NULL,
  keyword TEXT NOT NULL,
  related TEXT NOT NULL DEFAULT '[]',  -- JSON array
  kind TEXT NOT NULL DEFAULT 'new',    -- new | refresh
  page TEXT,                           -- page being refreshed
  planned_for TEXT NOT NULL,           -- YYYY-MM-DD
  status TEXT NOT NULL DEFAULT 'planned', -- planned | draft | approved | published | skipped
  title TEXT,
  meta TEXT,
  slug TEXT,
  content TEXT,
  wp_id INTEGER,
  url TEXT,                            -- live URL once published
  published_at TEXT,
  base_position REAL,
  last_position REAL,
  checked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (user_id, site, keyword)
);
CREATE INDEX IF NOT EXISTS idx_posts_user ON posts (user_id, site, planned_for);
