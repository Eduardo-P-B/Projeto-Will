-- Seed: 005_instructor_categories.sql
-- Objetivo: categorias habilitadas por instrutor (idempotente).

INSERT INTO instructor_categories (id, instructor_id, category_id, authorized_at)
VALUES
  (1, 1, 1, '2024-01-10'), -- Carlos: A
  (2, 1, 2, '2024-01-10'), -- Carlos: B
  (3, 2, 1, '2024-03-15'), -- Marina: A
  (4, 2, 3, '2024-03-15')  -- Marina: C
ON DUPLICATE KEY UPDATE
  authorized_at = VALUES(authorized_at),
  updated_at = CURRENT_TIMESTAMP(3);
