-- Migration: 007_create_vehicles.sql
-- Objetivo: criar tabela de veículos utilizados nas aulas práticas.
-- Referência: ADR-002, RN-04, RN-06, RN-10
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS vehicles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id BIGINT UNSIGNED NOT NULL,
  plate VARCHAR(10) NOT NULL COMMENT 'Placa no padrão Mercosul ou anterior, conforme cadastro',
  brand VARCHAR(80) NOT NULL,
  model VARCHAR(80) NOT NULL,
  model_year SMALLINT UNSIGNED NOT NULL,
  color VARCHAR(40) NULL,
  status ENUM('available', 'maintenance', 'inactive') NOT NULL DEFAULT 'available',
  fipe_code VARCHAR(20) NULL COMMENT 'Código FIPE de referência (integração BrasilAPI)',
  fipe_value DECIMAL(10,2) NULL COMMENT 'Valor de referência FIPE; campo monetário em DECIMAL',
  deleted_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_vehicles_plate UNIQUE (plate),
  CONSTRAINT chk_vehicles_model_year CHECK (model_year BETWEEN 1900 AND 2100),
  CONSTRAINT chk_vehicles_fipe_value CHECK (fipe_value IS NULL OR fipe_value >= 0),
  CONSTRAINT fk_vehicles_category_id FOREIGN KEY (category_id)
    REFERENCES categories (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_vehicles_category_id (category_id),
  INDEX idx_vehicles_status (status),
  INDEX idx_vehicles_deleted_at (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
