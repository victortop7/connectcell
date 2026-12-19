ALTER TABLE stages ADD COLUMN funnel TEXT NOT NULL DEFAULT 'vendas';
ALTER TABLE stages ADD COLUMN wait_hours INTEGER;
ALTER TABLE stages ADD COLUMN auto_send INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contacts ADD COLUMN prev_stage TEXT NOT NULL DEFAULT '';
ALTER TABLE contacts ADD COLUMN fu_sent_at INTEGER;
ALTER TABLE contacts ADD COLUMN fu_auto_at INTEGER;
INSERT OR IGNORE INTO stages (key, name, color, pos, funnel, wait_hours, auto_send) VALUES
 ('fu1','Flow up 1h','#eab308',101,'followup',24,0),
 ('fu24','Flow up 24h','#f59e0b',102,'followup',24,0),
 ('fu48','Flow up 48h','#f97316',103,'followup',24,0),
 ('fusem','Sem resposta','#64748b',104,'followup',NULL,0),
 ('re24','Reativação 24h','#06b6d4',201,'reativacao',24,1),
 ('re48','Reativação 48h','#3b82f6',202,'reativacao',24,0),
 ('re72','Reativação 72h','#14b8a6',203,'reativacao',24,0),
 ('resem','Sem resposta','#64748b',204,'reativacao',NULL,0);
