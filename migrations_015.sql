-- Histórico estruturado de mudanças de etapa (base do Relatório: por quais etapas cada lead passou e quando)
CREATE TABLE IF NOT EXISTS stage_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  from_key TEXT NOT NULL DEFAULT '',
  to_key TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stage_events_phone ON stage_events(phone, at);
CREATE INDEX IF NOT EXISTS idx_stage_events_at ON stage_events(at);
-- recupera o que já foi avisado no chat ("Etapa: A → B"), casando os nomes com as etapas
INSERT INTO stage_events (phone, from_key, to_key, at)
SELECT m.phone, sf.key, st.key, m.created_at
FROM messages m
JOIN stages sf ON sf.name = substr(m.body, 8, instr(m.body, ' → ') - 8)
JOIN stages st ON st.name = CASE
  WHEN instr(substr(m.body, instr(m.body, ' → ') + 3), ' (') > 0
  THEN substr(substr(m.body, instr(m.body, ' → ') + 3), 1, instr(substr(m.body, instr(m.body, ' → ') + 3), ' (') - 1)
  ELSE substr(m.body, instr(m.body, ' → ') + 3) END
WHERE m.type = 'etapa';
