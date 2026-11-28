-- Seed: 014_lesson_status_history.sql
-- Objetivo: historico de status de aulas praticas (idempotente).

INSERT INTO lesson_status_history (
  id, practical_lesson_id, previous_status, new_status, reason, changed_by_user_id, changed_at
)
VALUES
  (
    1, 2, 'scheduled', 'cancelled',
    'Chuva prevista para aula de moto (RN-06).', 1, '2026-11-28 10:00:00.000'
  ),
  (
    2, 3, 'scheduled', 'completed',
    'Aula concluida normalmente.', 1, '2026-11-20 13:55:00.000'
  )
ON DUPLICATE KEY UPDATE
  practical_lesson_id = VALUES(practical_lesson_id),
  previous_status = VALUES(previous_status),
  new_status = VALUES(new_status),
  reason = VALUES(reason),
  changed_by_user_id = VALUES(changed_by_user_id),
  changed_at = VALUES(changed_at),
  updated_at = CURRENT_TIMESTAMP(3);
