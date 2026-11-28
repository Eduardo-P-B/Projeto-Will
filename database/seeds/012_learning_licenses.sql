-- Seed: 012_learning_licenses.sql
-- Objetivo: Licencas de Aprendizagem de demonstracao (idempotente).

INSERT INTO learning_licenses (
  id, student_id, category_id, theory_exam_id, license_number, status, issued_at, expires_at, source, notes
)
VALUES
  (
    1, 1, 2, 1, 'LAD-DEMO-0001', 'issued',
    '2026-11-13 12:00:00.000', NULL, 'manual',
    'Licenca emitida apos aprovacao no exame teorico (demonstracao RN-01).'
  )
ON DUPLICATE KEY UPDATE
  student_id = VALUES(student_id),
  category_id = VALUES(category_id),
  theory_exam_id = VALUES(theory_exam_id),
  license_number = VALUES(license_number),
  status = VALUES(status),
  issued_at = VALUES(issued_at),
  expires_at = VALUES(expires_at),
  source = VALUES(source),
  notes = VALUES(notes),
  updated_at = CURRENT_TIMESTAMP(3);
