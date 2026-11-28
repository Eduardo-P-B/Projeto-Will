-- Migration: 012_create_lesson_status_history.sql
-- Objetivo: auditar mudanças de status de aulas práticas.
-- Referência: ADR-002
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS lesson_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  practical_lesson_id BIGINT UNSIGNED NOT NULL,
  previous_status ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'rescheduled') NULL,
  new_status ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'rescheduled') NOT NULL,
  reason VARCHAR(255) NULL,
  changed_by_user_id BIGINT UNSIGNED NULL,
  changed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_lesson_status_history_lesson_id FOREIGN KEY (practical_lesson_id)
    REFERENCES practical_lessons (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_lesson_status_history_user_id FOREIGN KEY (changed_by_user_id)
    REFERENCES users (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_lesson_status_history_lesson_changed (practical_lesson_id, changed_at),
  INDEX idx_lesson_status_history_changed_by (changed_by_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
