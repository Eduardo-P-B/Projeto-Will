-- Seed: 002_users.sql
-- Objetivo: usuarios de demonstracao para os 3 perfis (idempotente).
-- Senha de demonstração (todos): Demo@123
-- Hash Argon2id em formato PHC ($argon2id$v=19$m=19456,t=2,p=1$...), gerado com hash-wasm.
-- Para regenerar: npm run db:hash -- "Demo@123" "autoescola-demo1" (salt fixo mantém o seed reproduzível).

INSERT INTO users (id, role_id, name, email, password_hash, is_active, last_login_at, deleted_at)
VALUES
  (1, 1, 'Administrador Demo', 'admin@autoescola.local', '$argon2id$v=19$m=19456,t=2,p=1$YXV0b2VzY29sYS1kZW1vMQ$2f/MI7R2pDeZnmVrQVi+T455DBIxu06IMq6BYJFf0FY', 1, NULL, NULL),
  (2, 2, 'Instrutor Carlos Demo', 'instrutor.carlos@autoescola.local', '$argon2id$v=19$m=19456,t=2,p=1$YXV0b2VzY29sYS1kZW1vMg$ii6I4lIJzeq8bCBF0CYNeM0VkpRjRaxTDwMfMZ9VVSQ', 1, NULL, NULL),
  (3, 2, 'Instrutora Marina Demo', 'instrutora.marina@autoescola.local', '$argon2id$v=19$m=19456,t=2,p=1$YXV0b2VzY29sYS1kZW1vMw$pRrBNxAl2vzxpLEx1Aw+rao5Kgr2iI+TdOA/d9dm6/E', 1, NULL, NULL),
  (4, 3, 'Aluno Ana Demo', 'aluno.ana@autoescola.local', '$argon2id$v=19$m=19456,t=2,p=1$YXV0b2VzY29sYS1kZW1vNA$YUxsfNmLIn1qvD5XEeGwvj0dFfSVjXaWQ6SIEvMSaeg', 1, NULL, NULL),
  (5, 3, 'Aluno Bruno Demo', 'aluno.bruno@autoescola.local', '$argon2id$v=19$m=19456,t=2,p=1$YXV0b2VzY29sYS1kZW1vNQ$yVS00Xe/XlUqGZWYWTpEKVjDzUnm4VdJ0Nw0zAy3Cds', 1, NULL, NULL)
ON DUPLICATE KEY UPDATE
  role_id = VALUES(role_id),
  name = VALUES(name),
  email = VALUES(email),
  password_hash = VALUES(password_hash),
  is_active = VALUES(is_active),
  deleted_at = VALUES(deleted_at),
  updated_at = CURRENT_TIMESTAMP(3);
