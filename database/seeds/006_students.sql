-- Seed: 006_students.sql
-- Objetivo: alunos de demonstracao (idempotente). Dados ficticios.

INSERT INTO students (
  id, user_id, full_name, cpf, birth_date, email, phone, cep, street, number, complement,
  neighborhood, city, state, desired_category_id, status, notes, deleted_at
)
VALUES
  (
    1, 4, 'Ana Aluna Demo', '12345678901', '2002-05-10', 'aluno.ana@autoescola.local', '11988880001',
    '01001000', 'Praca da Se', '100', 'Apto 11', 'Se', 'Sao Paulo', 'SP', 2, 'active',
    'Aluna de demonstracao para primeira habilitacao B.', NULL
  ),
  (
    2, 5, 'Bruno Aluno Demo', '98765432100', '1998-09-21', 'aluno.bruno@autoescola.local', '11988880002',
    '13010000', 'Rua Barao de Jaguara', '200', NULL, 'Centro', 'Campinas', 'SP', 1, 'active',
    'Aluno de demonstracao para categoria A.', NULL
  ),
  (
    3, NULL, 'Carla Aluna Demo', '45678912300', '1995-01-30', 'carla.demo@autoescola.local', '11988880003',
    '40020000', 'Avenida Sete de Setembro', '300', NULL, 'Centro', 'Salvador', 'BA', 3, 'active',
    'Aluna sem usuario vinculado (cadastro administrativo).', NULL
  )
ON DUPLICATE KEY UPDATE
  user_id = VALUES(user_id),
  full_name = VALUES(full_name),
  cpf = VALUES(cpf),
  birth_date = VALUES(birth_date),
  email = VALUES(email),
  phone = VALUES(phone),
  cep = VALUES(cep),
  street = VALUES(street),
  number = VALUES(number),
  complement = VALUES(complement),
  neighborhood = VALUES(neighborhood),
  city = VALUES(city),
  state = VALUES(state),
  desired_category_id = VALUES(desired_category_id),
  status = VALUES(status),
  notes = VALUES(notes),
  deleted_at = VALUES(deleted_at),
  updated_at = CURRENT_TIMESTAMP(3);
