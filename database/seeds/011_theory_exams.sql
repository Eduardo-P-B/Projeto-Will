-- Seed: 011_theory_exams.sql
-- Objetivo: evidencia de exame teorico (idempotente).
-- Observacao: valores refletem piso federal vigente (30 questoes, 20 acertos) apenas como dado de exemplo.

INSERT INTO theory_exams (
  id, student_id, score, questions, min_correct, attempt, approved, taken_at, approved_at, source, evidence_reference, notes
)
VALUES
  (
    1, 1, 24, 30, 20, 1, 1,
    '2026-11-12 13:00:00.000', '2026-11-12 13:00:00.000',
    'manual', 'EXAM-DEMO-ANA-001', 'Aprovacao registrada para demonstracao de RN-01.'
  ),
  (
    2, 2, 18, 30, 20, 1, 0,
    '2026-11-12 13:00:00.000', NULL,
    'manual', 'EXAM-DEMO-BRUNO-001', 'Tentativa sem aprovacao; aluno ainda nao apto ao gate legal.'
  )
ON DUPLICATE KEY UPDATE
  student_id = VALUES(student_id),
  score = VALUES(score),
  questions = VALUES(questions),
  min_correct = VALUES(min_correct),
  attempt = VALUES(attempt),
  approved = VALUES(approved),
  taken_at = VALUES(taken_at),
  approved_at = VALUES(approved_at),
  source = VALUES(source),
  evidence_reference = VALUES(evidence_reference),
  notes = VALUES(notes),
  updated_at = CURRENT_TIMESTAMP(3);
