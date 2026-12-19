-- Mídias no chat: áudio, vídeo, foto e documento (mesmo mecanismo do Connect Óticas)
ALTER TABLE messages ADD COLUMN type TEXT NOT NULL DEFAULT 'texto';
ALTER TABLE messages ADD COLUMN file_name TEXT NOT NULL DEFAULT '';
ALTER TABLE messages ADD COLUMN file_id TEXT;

-- Arquivos enviados pela tela, em pedaços (cada valor do D1 aceita até 2 MB). Apagados após 3 dias.
CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, name TEXT NOT NULL, mime TEXT NOT NULL DEFAULT '',
  size INTEGER NOT NULL, parts INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS file_parts (
  file_id TEXT NOT NULL, n INTEGER NOT NULL, data BLOB NOT NULL, PRIMARY KEY (file_id, n)
);
