-- Migration: 004_create_students.sql
-- Objetivo: criar tabela de alunos com dados pessoais e vínculo opcional com usuário.
-- Referência: ADR-002, ADR-008, RN-01, RN-12
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS students (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL COMMENT 'Vínculo opcional com credencial de acesso do aluno',
  full_name VARCHAR(120) NOT NULL,
  cpf CHAR(11) NOT NULL COMMENT 'Somente dígitos; mascarar em logs/UI quando necessário',
  birth_date DATE NULL,
  email VARCHAR(255) NULL,
  phone VARCHAR(20) NULL,
  cep CHAR(8) NULL,
  street VARCHAR(120) NULL,
  number VARCHAR(20) NULL,
  complement VARCHAR(80) NULL,
  neighborhood VARCHAR(80) NULL,
  city VARCHAR(80) NULL,
  state CHAR(2) NULL COMMENT 'UF; não inferir UF específica do cliente (R-19)',
  desired_category_id BIGINT UNSIGNED NULL,
  status ENUM('active', 'inactive', 'completed', 'cancelled') NOT NULL DEFAULT 'active',
  notes TEXT NULL,
  deleted_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_students_cpf UNIQUE (cpf),
  CONSTRAINT uq_students_user_id UNIQUE (user_id),
  CONSTRAINT fk_students_user_id FOREIGN KEY (user_id)
    REFERENCES users (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_students_desired_category_id FOREIGN KEY (desired_category_id)
    REFERENCES categories (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_students_status (status),
  INDEX idx_students_deleted_at (deleted_at),
  INDEX idx_students_desired_category_id (desired_category_id),
  INDEX idx_students_full_name (full_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
