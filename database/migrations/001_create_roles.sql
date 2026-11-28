-- Migration: 001_create_roles.sql
-- Objetivo: criar tabela de perfis de acesso (RBAC).
-- Referência: ADR-002, ADR-003
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS roles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL COMMENT 'Identificador estável do perfil: admin, instructor, student',
  name VARCHAR(80) NOT NULL COMMENT 'Nome exibível do perfil',
  description VARCHAR(255) NULL COMMENT 'Descrição do perfil',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_roles_code UNIQUE (code),
  CONSTRAINT chk_roles_code CHECK (code IN ('admin', 'instructor', 'student'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
