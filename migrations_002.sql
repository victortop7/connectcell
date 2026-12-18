CREATE TABLE IF NOT EXISTS products (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  category   TEXT NOT NULL DEFAULT 'celular',
  brand      TEXT NOT NULL DEFAULT '',
  name       TEXT NOT NULL,
  spec       TEXT NOT NULL DEFAULT '',
  colors     TEXT NOT NULL DEFAULT '',
  price      REAL NOT NULL,
  inst10     REAL,
  inst12     REAL,
  active     INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_products_active ON products(active, category, brand);
ALTER TABLE contacts ADD COLUMN quote_at INTEGER;
ALTER TABLE contacts ADD COLUMN followups INTEGER NOT NULL DEFAULT 0;
INSERT OR IGNORE INTO settings (key, value) VALUES ('fee10_pct', ''), ('fee12_pct', ''), ('store_name', 'MD Imports');
