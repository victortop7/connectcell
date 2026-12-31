-- Especificações por modelo (texto editável: linhas "## Grupo" e "Item: valor") + fonte
CREATE TABLE IF NOT EXISTS product_specs (
  name_key TEXT PRIMARY KEY,
  text TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL DEFAULT 0
);
