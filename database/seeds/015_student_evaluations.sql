-- Seed: 015_student_evaluations.sql
-- Objetivo: avaliacoes de desempenho (idempotente).

INSERT INTO student_evaluations (
  id, student_id, practical_lesson_id, instructor_id, score, performance_level, strengths, weaknesses, notes, evaluated_at
)
VALUES
  (
    1, 1, 3, 1, 8.50, 'good',
    'Boa nocao de espaco e controle de embreagem.',
    'Precisa antecipar melhor conversoes.',
    'Evolucao consistente na aula pratica.',
    '2026-11-20 14:00:00.000'
  )
ON DUPLICATE KEY UPDATE
  student_id = VALUES(student_id),
  practical_lesson_id = VALUES(practical_lesson_id),
  instructor_id = VALUES(instructor_id),
  score = VALUES(score),
  performance_level = VALUES(performance_level),
  strengths = VALUES(strengths),
  weaknesses = VALUES(weaknesses),
  notes = VALUES(notes),
  evaluated_at = VALUES(evaluated_at),
  updated_at = CURRENT_TIMESTAMP(3);
