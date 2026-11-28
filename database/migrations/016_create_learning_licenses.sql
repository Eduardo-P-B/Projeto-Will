-- Migration: 016_create_learning_licenses.sql
-- Objetivo: registrar Licença de Aprendizagem expedida (evidência legal).
-- Referência: ADR-009, RN-01, Res. CONTRAN 1.020/2025
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS learning_licenses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  theory_exam_id BIGINT UNSIGNED NULL COMMENT 'Exame teórico que fundamentou a licença, quando aplicável',
  license_number VARCHAR(40) NULL,
  status ENUM('issued', 'expired', 'cancelled', 'suspended') NOT NULL DEFAULT 'issued',
  issued_at DATETIME(3) NOT NULL COMMENT 'UTC',
  expires_at DATETIME(3) NULL COMMENT 'UTC; NULL quando validade segue regra do processo',
  source VARCHAR(80) NOT NULL DEFAULT 'manual',
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_learning_licenses_number UNIQUE (license_number),
  CONSTRAINT chk_learning_licenses_period CHECK (expires_at IS NULL OR expires_at >= issued_at),
  CONSTRAINT fk_learning_licenses_student_id FOREIGN KEY (student_id)
    REFERENCES students (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_learning_licenses_category_id FOREIGN KEY (category_id)
    REFERENCES categories (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_learning_licenses_theory_exam_id FOREIGN KEY (theory_exam_id)
    REFERENCES theory_exams (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_learning_licenses_student_status (student_id, status, issued_at),
  INDEX idx_learning_licenses_category_id (category_id),
  INDEX idx_learning_licenses_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
