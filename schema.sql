CREATE TABLE IF NOT EXISTS contacts (
  phone      TEXT PRIMARY KEY,
  name       TEXT NOT NULL DEFAULT '',
  brand      TEXT NOT NULL DEFAULT '',
  item       TEXT NOT NULL DEFAULT '',
  stage      TEXT NOT NULL DEFAULT 'novo',
  mode       TEXT NOT NULL DEFAULT 'off',
  unread     INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_at    INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  phone      TEXT NOT NULL,
  sender     TEXT NOT NULL,
  body       TEXT NOT NULL,
  ext_id     TEXT,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_ext ON messages(ext_id) WHERE ext_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_phone ON messages(phone, id);
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO settings (key, value) VALUES ('default_mode', 'off'), ('promo', '1'), ('hours', '09:00 às 19:00');
