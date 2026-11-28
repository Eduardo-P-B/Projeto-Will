-- Seed: 016_notifications.sql
-- Objetivo: notificacoes de demonstracao (idempotente).

INSERT INTO notifications (
  id, student_id, user_id, practical_lesson_id, type, channel, status,
  subject, message, scheduled_for, sent_at, read_at
)
VALUES
  (
    1, 1, 4, 1, 'reminder', 'in_app', 'sent',
    'Lembrete de aula pratica',
    'Voce tem uma aula pratica agendada para 2026-11-28 10:00 (horario local de exibicao).',
    '2026-11-27 13:00:00.000', '2026-11-27 13:00:05.000', NULL
  ),
  (
    2, 2, 5, 2, 'reschedule', 'in_app', 'sent',
    'Aula cancelada por clima',
    'Sua aula de moto foi cancelada por previsao de chuva. Aguarde remarcacao.',
    '2026-11-28 10:00:00.000', '2026-11-28 10:00:05.000', NULL
  )
ON DUPLICATE KEY UPDATE
  student_id = VALUES(student_id),
  user_id = VALUES(user_id),
  practical_lesson_id = VALUES(practical_lesson_id),
  type = VALUES(type),
  channel = VALUES(channel),
  status = VALUES(status),
  subject = VALUES(subject),
  message = VALUES(message),
  scheduled_for = VALUES(scheduled_for),
  sent_at = VALUES(sent_at),
  read_at = VALUES(read_at),
  updated_at = CURRENT_TIMESTAMP(3);
