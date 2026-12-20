-- Reativação: as 4 tentativas saem sozinhas, cada uma com a sua mensagem
UPDATE stages SET auto_send = 1 WHERE key IN ('re24','re48','re72','re96');
INSERT INTO settings (key, value) VALUES ('reativacao_msgs', '["Oi! Conseguiu dar uma olhadinha na nossa proposta?","Ainda tem interesse no aparelho? Estou à disposição para te ajudar! 📱","Que tal aproveitar e garantir seu celular novo? Posso verificar as melhores condições para você! 🚀","Oi! 😊 Ainda está procurando seu celular novo? Quando quiser, será um prazer atender você aqui na MD Imports!"]')
  ON CONFLICT(key) DO UPDATE SET value = excluded.value;
