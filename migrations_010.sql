-- Saudação por chatbot: etapas com os nomes do funil e controle para a saudação sair uma vez só
ALTER TABLE contacts ADD COLUMN greet_claim INTEGER;
UPDATE stages SET name = 'Novo contato' WHERE key = 'novo';
UPDATE stages SET name = 'Levantando necessidade' WHERE key = 'atendimento';
