-- Migration: 018_create_setting_history.sql
-- Objetivo: auditar alterações de parâmetros em settings.
-- Referência: ADR-009
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS setting_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_id BIGINT UNSIGNED NOT NULL,
  old_value_text TEXT NULL,
  new_value_text TEXT NOT NULL,
  changed_by_user_id BIGINT UNSIGNED NULL,
  change_reason VARCHAR(255) NULL,
  changed_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT fk_setting_history_setting_id FOREIGN KEY (setting_id)
    REFERENCES settings (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_setting_history_changed_by_user_id FOREIGN KEY (changed_by_user_id)
    REFERENCES users (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_setting_history_setting_changed (setting_id, changed_at),
  INDEX idx_setting_history_changed_by (changed_by_user_id),
  INDEX idx_setting_history_changed_at (changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
