-- Migration: 009_create_theory_classes.sql
-- Objetivo: criar tabela de turmas teóricas.
-- Referência: ADR-002, RN-09
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS theory_classes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  instructor_id BIGINT UNSIGNED NOT NULL,
  subject VARCHAR(120) NOT NULL,
  start_at DATETIME(3) NOT NULL COMMENT 'UTC',
  end_at DATETIME(3) NOT NULL COMMENT 'UTC',
  capacity SMALLINT UNSIGNED NOT NULL DEFAULT 15 COMMENT 'RN-09: limite padrão do cliente; não é piso legal federal',
  status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
  location VARCHAR(120) NULL,
  notes TEXT NULL,
  deleted_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_theory_classes_period CHECK (end_at > start_at),
  CONSTRAINT chk_theory_classes_capacity CHECK (capacity > 0),
  CONSTRAINT fk_theory_classes_instructor_id FOREIGN KEY (instructor_id)
    REFERENCES instructors (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_theory_classes_instructor_start (instructor_id, start_at),
  INDEX idx_theory_classes_status_start (status, start_at),
  INDEX idx_theory_classes_deleted_at (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
