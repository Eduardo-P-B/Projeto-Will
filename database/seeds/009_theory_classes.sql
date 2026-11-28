-- Seed: 009_theory_classes.sql
-- Objetivo: turmas teoricas de demonstracao (idempotente).

INSERT INTO theory_classes (id, instructor_id, subject, start_at, end_at, capacity, status, location, notes, deleted_at)
VALUES
  (
    1, 1, 'Legislacao de transito - fundamentos',
    '2026-11-10 18:00:00.000', '2026-11-10 20:00:00.000', 15, 'completed',
    'Sala 1', 'Turma concluida para demonstracao.', NULL
  ),
  (
    2, 1, 'Direcao defensiva e cidadania',
    '2026-12-05 18:00:00.000', '2026-12-05 20:00:00.000', 15, 'scheduled',
    'Sala 1', 'Turma futura para demonstracao.', NULL
  )
ON DUPLICATE KEY UPDATE
  instructor_id = VALUES(instructor_id),
  subject = VALUES(subject),
  start_at = VALUES(start_at),
  end_at = VALUES(end_at),
  capacity = VALUES(capacity),
  status = VALUES(status),
  location = VALUES(location),
  notes = VALUES(notes),
  deleted_at = VALUES(deleted_at),
  updated_at = CURRENT_TIMESTAMP(3);
