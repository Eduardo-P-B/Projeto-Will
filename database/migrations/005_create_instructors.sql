-- Migration: 005_create_instructors.sql
-- Objetivo: criar tabela de instrutores vinculada a usuário.
-- Referência: ADR-002, RN-03
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS instructors (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  cpf CHAR(11) NOT NULL,
  cnh_number VARCHAR(20) NOT NULL,
  cnh_category VARCHAR(10) NOT NULL COMMENT 'Categoria da CNH do instrutor; validação fina no domínio',
  hire_date DATE NULL,
  phone VARCHAR(20) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  deleted_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_instructors_user_id UNIQUE (user_id),
  CONSTRAINT uq_instructors_cpf UNIQUE (cpf),
  CONSTRAINT uq_instructors_cnh_number UNIQUE (cnh_number),
  CONSTRAINT chk_instructors_is_active CHECK (is_active IN (0, 1)),
  CONSTRAINT fk_instructors_user_id FOREIGN KEY (user_id)
    REFERENCES users (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_instructors_is_active (is_active),
  INDEX idx_instructors_deleted_at (deleted_at),
  INDEX idx_instructors_full_name (full_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
