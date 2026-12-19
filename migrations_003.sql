ALTER TABLE contacts ADD COLUMN status TEXT NOT NULL DEFAULT 'aberto';
ALTER TABLE contacts ADD COLUMN priority TEXT NOT NULL DEFAULT 'normal';
ALTER TABLE contacts ADD COLUMN value REAL NOT NULL DEFAULT 0;
ALTER TABLE contacts ADD COLUMN tags TEXT NOT NULL DEFAULT '';
ALTER TABLE contacts ADD COLUMN notes TEXT NOT NULL DEFAULT '';
ALTER TABLE contacts ADD COLUMN origin TEXT NOT NULL DEFAULT '';
ALTER TABLE contacts ADD COLUMN stage_since INTEGER;
CREATE TABLE IF NOT EXISTS stages (key TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, pos INTEGER NOT NULL);
INSERT OR IGNORE INTO stages (key, name, color, pos) VALUES
 ('novo','Novo lead','#94a3b8',1),('atendimento','Em atendimento','#4c9ffe',2),('orcamento','Orçamento enviado','#f0b429',3),
 ('reservado','Negociação / reservado','#fb923c',4),('fechado','Venda ganha','#2dd4a0',90),('perdido','Lead perdido','#ef5350',91);
CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_tasks_date ON tasks(done, date);
CREATE TABLE IF NOT EXISTS quick_replies (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, shortcut TEXT NOT NULL DEFAULT '', body TEXT NOT NULL);
INSERT INTO quick_replies (title, shortcut, body) VALUES
 ('Saudação','oi','{saudacao}, {nome}! Seja bem-vindo à MD Imports. Como posso ajudar?'),
 ('Garantia e brindes','garantia','Aparelhos com 1 ano de garantia. Carregador completo, capinha e película de hidrogel de fábrica, mais fone de ouvido. Assistência técnica especializada em Fortaleza.'),
 ('Instagram','insta','Consulte nosso Instagram 😊⬇️
https://www.instagram.com/mdimports_ix?igsh=am5hMmlrdDFjNXI2'),
 ('Pedir endereço','end','Me envia seu endereço completo, por favor? Sua entrega pode chegar em até 1 hora e meia.');
