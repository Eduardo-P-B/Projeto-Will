-- Migration: 014_create_student_evaluations.sql
-- Objetivo: registrar desempenho e observações de aulas práticas (RN-12).
-- Referência: ADR-002, RN-12
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS student_evaluations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  practical_lesson_id BIGINT UNSIGNED NULL,
  instructor_id BIGINT UNSIGNED NULL,
  score DECIMAL(5,2) NULL COMMENT 'Escala 0-10; normalizar no domínio conforme política',
  performance_level ENUM('excellent', 'good', 'regular', 'needs_attention') NULL,
  strengths TEXT NULL,
  weaknesses TEXT NULL,
  notes TEXT NULL,
  evaluated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_student_evaluations_score CHECK (score IS NULL OR (score >= 0 AND score <= 10)),
  CONSTRAINT fk_student_evaluations_student_id FOREIGN KEY (student_id)
    REFERENCES students (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_student_evaluations_lesson_id FOREIGN KEY (practical_lesson_id)
    REFERENCES practical_lessons (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT fk_student_evaluations_instructor_id FOREIGN KEY (instructor_id)
    REFERENCES instructors (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_student_evaluations_student_evaluated (student_id, evaluated_at),
  INDEX idx_student_evaluations_lesson_id (practical_lesson_id),
  INDEX idx_student_evaluations_instructor_id (instructor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
