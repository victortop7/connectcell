-- 4 tentativas em cada funil antes de "Sem resposta"
UPDATE stages SET pos = 105 WHERE key = 'fusem';
UPDATE stages SET pos = 205 WHERE key = 'resem';
INSERT OR IGNORE INTO stages (key, name, color, pos, funnel, wait_hours, auto_send) VALUES
 ('fu72','Flow up 72h','#ef4444',104,'followup',24,0),
 ('re96','Reativação 96h','#22c55e',204,'reativacao',24,0);
