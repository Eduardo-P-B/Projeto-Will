-- Migration: 015_create_theory_exams.sql
-- Objetivo: registrar tentativas e aprovação do exame teórico (evidência legal).
-- Referência: ADR-009, RN-01, Res. CONTRAN 1.020/2025
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS theory_exams (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  score SMALLINT UNSIGNED NOT NULL COMMENT 'Acertos obtidos',
  questions SMALLINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'Total de questões; padrão federal atual 30',
  min_correct SMALLINT UNSIGNED NOT NULL DEFAULT 20 COMMENT 'Mínimo para aprovação no momento do registro',
  attempt SMALLINT UNSIGNED NOT NULL DEFAULT 1,
  approved TINYINT(1) NOT NULL,
  taken_at DATETIME(3) NOT NULL COMMENT 'UTC',
  approved_at DATETIME(3) NULL COMMENT 'UTC; preenchido quando aprovado',
  source VARCHAR(80) NOT NULL DEFAULT 'manual' COMMENT 'manual, renach, import, etc.',
  evidence_reference VARCHAR(255) NULL COMMENT 'Protocolo/certificado; não armazenar documento sensível desnecessário',
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_theory_exams_score CHECK (score >= 0 AND score <= questions),
  CONSTRAINT chk_theory_exams_questions CHECK (questions > 0),
  CONSTRAINT chk_theory_exams_min_correct CHECK (min_correct > 0 AND min_correct <= questions),
  CONSTRAINT chk_theory_exams_attempt CHECK (attempt > 0),
  CONSTRAINT chk_theory_exams_approved CHECK (approved IN (0, 1)),
  CONSTRAINT chk_theory_exams_approved_at CHECK (
    (approved = 0 AND approved_at IS NULL) OR
    (approved = 1 AND approved_at IS NOT NULL)
  ),
  CONSTRAINT fk_theory_exams_student_id FOREIGN KEY (student_id)
    REFERENCES students (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_theory_exams_student_taken (student_id, taken_at),
  INDEX idx_theory_exams_student_approved (student_id, approved, approved_at),
  INDEX idx_theory_exams_taken_at (taken_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
