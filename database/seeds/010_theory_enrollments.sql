-- Seed: 010_theory_enrollments.sql
-- Objetivo: matriculas em turmas teoricas (idempotente).

INSERT INTO theory_enrollments (id, theory_class_id, student_id, attendance_status, grade, notes, enrolled_at)
VALUES
  (1, 1, 1, 'present', 85.00, 'Participacao satisfatoria.', '2026-11-01 12:00:00.000'),
  (2, 1, 2, 'present', 90.00, 'Participacao satisfatoria.', '2026-11-01 12:05:00.000'),
  (3, 2, 1, 'enrolled', NULL, 'Matricula futura.', '2026-11-25 12:00:00.000'),
  (4, 2, 3, 'enrolled', NULL, 'Matricula futura.', '2026-11-25 12:10:00.000')
ON DUPLICATE KEY UPDATE
  attendance_status = VALUES(attendance_status),
  grade = VALUES(grade),
  notes = VALUES(notes),
  enrolled_at = VALUES(enrolled_at),
  updated_at = CURRENT_TIMESTAMP(3);
