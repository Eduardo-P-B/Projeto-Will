-- Migration: 017_create_settings.sql
-- Objetivo: criar parâmetros configuráveis por escopo (federal/state/client/project).
-- Referência: ADR-009, R-19, R-20
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS settings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key VARCHAR(80) NOT NULL,
  scope ENUM('federal', 'state', 'client', 'project') NOT NULL,
  uf CHAR(2) NULL COMMENT 'Obrigatório conceitualmente para scope=state; NULL para escopos não estaduais',
  value_type ENUM('boolean', 'integer', 'decimal', 'string', 'enum', 'duration', 'json') NOT NULL,
  value_text TEXT NOT NULL COMMENT 'Valor serializado como texto/JSON; interpretação pelo value_type',
  description VARCHAR(255) NULL,
  legal_reference VARCHAR(255) NULL,
  is_editable_by_ui TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Piso federal não deve ser editável pela UI',
  updated_by_user_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_settings_editable_by_ui CHECK (is_editable_by_ui IN (0, 1)),
  CONSTRAINT chk_settings_scope_uf CHECK (
    (scope = 'state' AND uf IS NOT NULL) OR
    (scope <> 'state' AND uf IS NULL)
  ),
  CONSTRAINT chk_settings_federal_not_editable CHECK (
    scope <> 'federal' OR is_editable_by_ui = 0
  ),
  UNIQUE INDEX uq_settings_key_scope_uf (setting_key, scope, (IFNULL(uf, ''))),
  CONSTRAINT fk_settings_updated_by_user_id FOREIGN KEY (updated_by_user_id)
    REFERENCES users (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_settings_key (setting_key),
  INDEX idx_settings_scope_uf (scope, uf),
  INDEX idx_settings_updated_by_user_id (updated_by_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
