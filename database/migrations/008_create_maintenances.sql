-- Migration: 008_create_maintenances.sql
-- Objetivo: criar tabela de manutenções de veículos.
-- Referência: ADR-002, RN-04, RN-10
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS maintenances (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  vehicle_id BIGINT UNSIGNED NOT NULL,
  type ENUM('preventive', 'corrective', 'inspection') NOT NULL,
  description TEXT NOT NULL,
  status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
  start_at DATETIME(3) NOT NULL,
  end_at DATETIME(3) NULL,
  cost DECIMAL(10,2) NULL,
  notes TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_maintenances_period CHECK (end_at IS NULL OR end_at >= start_at),
  CONSTRAINT chk_maintenances_cost CHECK (cost IS NULL OR cost >= 0),
  CONSTRAINT fk_maintenances_vehicle_id FOREIGN KEY (vehicle_id)
    REFERENCES vehicles (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_maintenances_vehicle_id_status (vehicle_id, status),
  INDEX idx_maintenances_vehicle_period (vehicle_id, start_at, end_at),
  INDEX idx_maintenances_start_at (start_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
