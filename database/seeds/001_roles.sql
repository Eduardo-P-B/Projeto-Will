-- Seed: 001_roles.sql
-- Objetivo: perfis de acesso (idempotente).
-- Referencia: ADR-003

INSERT INTO roles (id, code, name, description)
VALUES
  (1, 'admin', 'Administrador', 'Gestao completa do sistema'),
  (2, 'instructor', 'Instrutor', 'Acesso a agenda, turmas e acompanhamento'),
  (3, 'student', 'Aluno', 'Acesso ao proprio cadastro e progresso')
ON DUPLICATE KEY UPDATE
  name = VALUES(name),
  description = VALUES(description),
  updated_at = CURRENT_TIMESTAMP(3);
