-- Flow up automático: saudação sem resposta em 30 min entra na etapa 1h; cada etapa manda a sua mensagem
ALTER TABLE contacts ADD COLUMN fu_greet INTEGER NOT NULL DEFAULT 0;
UPDATE stages SET auto_send = 1 WHERE key IN ('fu1','fu24','fu48','fu72');
UPDATE stages SET name = 'Lead sem resposta' WHERE key = 'fusem';
