-- Seed: 013_practical_lessons.sql
-- Objetivo: aulas praticas de demonstracao (idempotente).

INSERT INTO practical_lessons (
  id, student_id, instructor_id, vehicle_id, category_id, start_at, end_at, status,
  weather_condition, weather_rain_probability, is_flood_risk, rescheduled_from_id, notes
)
VALUES
  (
    1, 1, 1, 1, 2,
    '2026-11-28 13:00:00.000', '2026-11-28 13:50:00.000', 'scheduled',
    'clear', 10.00, 0, NULL,
    'Aula agendada - aluno com exame aprovado e licenca emitida.'
  ),
  (
    2, 2, 2, 2, 1,
    '2026-11-29 13:00:00.000', '2026-11-29 13:50:00.000', 'cancelled',
    'rain', 80.00, 0, NULL,
    'Exemplo de cancelamento por condicao climatica (RN-06).'
  ),
  (
    3, 1, 1, 1, 2,
    '2026-11-20 13:00:00.000', '2026-11-20 13:50:00.000', 'completed',
    'clear', 5.00, 0, NULL,
    'Aula concluida para relatorio de desempenho.'
  )
ON DUPLICATE KEY UPDATE
  student_id = VALUES(student_id),
  instructor_id = VALUES(instructor_id),
  vehicle_id = VALUES(vehicle_id),
  category_id = VALUES(category_id),
  start_at = VALUES(start_at),
  end_at = VALUES(end_at),
  status = VALUES(status),
  weather_condition = VALUES(weather_condition),
  weather_rain_probability = VALUES(weather_rain_probability),
  is_flood_risk = VALUES(is_flood_risk),
  rescheduled_from_id = VALUES(rescheduled_from_id),
  notes = VALUES(notes),
  updated_at = CURRENT_TIMESTAMP(3);
