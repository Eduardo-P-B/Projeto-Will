-- Migration: 010_create_theory_enrollments.sql
-- Objetivo: criar matrícula de alunos em turmas teóricas (N:N) com presença/nota.
-- Referência: ADR-002, RN-09, RN-12
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS theory_enrollments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  theory_class_id BIGINT UNSIGNED NOT NULL,
  student_id BIGINT UNSIGNED NOT NULL,
  attendance_status ENUM('enrolled', 'present', 'absent', 'cancelled') NOT NULL DEFAULT 'enrolled',
  grade DECIMAL(5,2) NULL COMMENT 'Nota interna/pedagógica do CFC; não confundir com exame teórico legal',
  notes TEXT NULL,
  enrolled_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_theory_enrollments_class_student UNIQUE (theory_class_id, student_id),
  CONSTRAINT chk_theory_enrollments_grade CHECK (grade IS NULL OR (grade >= 0 AND grade <= 100)),
  CONSTRAINT fk_theory_enrollments_class_id FOREIGN KEY (theory_class_id)
    REFERENCES theory_classes (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_theory_enrollments_student_id FOREIGN KEY (student_id)
    REFERENCES students (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_theory_enrollments_class_id (theory_class_id),
  INDEX idx_theory_enrollments_student_id (student_id),
  INDEX idx_theory_enrollments_attendance (attendance_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
