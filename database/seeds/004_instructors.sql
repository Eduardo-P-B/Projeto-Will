-- Seed: 004_instructors.sql
-- Objetivo: instrutores de demonstracao (idempotente).

INSERT INTO instructors (id, user_id, full_name, cpf, cnh_number, cnh_category, hire_date, phone, is_active, deleted_at)
VALUES
  (1, 2, 'Carlos Instrutor Demo', '11122233344', 'CNHDEMO0001', 'AB', '2024-01-10', '11999990001', 1, NULL),
  (2, 3, 'Marina Instrutora Demo', '55566677788', 'CNHDEMO0002', 'AC', '2024-03-15', '11999990002', 1, NULL)
ON DUPLICATE KEY UPDATE
  user_id = VALUES(user_id),
  full_name = VALUES(full_name),
  cpf = VALUES(cpf),
  cnh_number = VALUES(cnh_number),
  cnh_category = VALUES(cnh_category),
  hire_date = VALUES(hire_date),
  phone = VALUES(phone),
  is_active = VALUES(is_active),
  deleted_at = VALUES(deleted_at),
  updated_at = CURRENT_TIMESTAMP(3);
