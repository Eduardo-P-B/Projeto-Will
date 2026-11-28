-- Migration: 011_create_practical_lessons.sql
-- Objetivo: criar tabela de aulas práticas individuais.
-- Referência: ADR-002, RN-01..RN-08, RN-10, RN-12
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS practical_lessons (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NOT NULL,
  instructor_id BIGINT UNSIGNED NOT NULL,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL COMMENT 'Categoria da aula; deve ser compatível com instrutor e veículo no domínio',
  start_at DATETIME(3) NOT NULL COMMENT 'UTC',
  end_at DATETIME(3) NOT NULL COMMENT 'UTC',
  status ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'rescheduled') NOT NULL DEFAULT 'scheduled',
  weather_condition VARCHAR(80) NULL COMMENT 'Resumo de clima no agendamento/confirmação (RN-06..08)',
  weather_rain_probability DECIMAL(5,2) NULL,
  is_flood_risk TINYINT(1) NOT NULL DEFAULT 0,
  rescheduled_from_id BIGINT UNSIGNED NULL,
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_practical_lessons_period CHECK (end_at > start_at),
  CONSTRAINT chk_practical_lessons_rain_probability CHECK (
    weather_rain_probability IS NULL OR (weather_rain_probability >= 0 AND weather_rain_probability <= 100)
  ),
  CONSTRAINT chk_practical_lessons_flood_risk CHECK (is_flood_risk IN (0, 1)),
  CONSTRAINT fk_practical_lessons_student_id FOREIGN KEY (student_id)
    REFERENCES students (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_practical_lessons_instructor_id FOREIGN KEY (instructor_id)
    REFERENCES instructors (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_practical_lessons_vehicle_id FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_practical_lessons_category_id FOREIGN KEY (category_id)
    REFERENCES categories (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_practical_lessons_rescheduled_from_id FOREIGN KEY (rescheduled_from_id)
    REFERENCES practical_lessons (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_practical_lessons_student_start (student_id, start_at),
  INDEX idx_practical_lessons_instructor_start (instructor_id, start_at),
  INDEX idx_practical_lessons_vehicle_start (vehicle_id, start_at),
  INDEX idx_practical_lessons_status_start (status, start_at),
  INDEX idx_practical_lessons_category_id (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
