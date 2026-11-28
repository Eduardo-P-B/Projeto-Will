-- Migration: 006_create_instructor_categories.sql
-- Objetivo: criar relação N:N entre instrutores e categorias habilitadas.
-- Referência: ADR-002, RN-03
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS instructor_categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  instructor_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  authorized_at DATE NULL COMMENT 'Data em que a habilitação para instrução foi autorizada',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT uq_instructor_categories UNIQUE (instructor_id, category_id),
  CONSTRAINT fk_instructor_categories_instructor_id FOREIGN KEY (instructor_id)
    REFERENCES instructors (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  CONSTRAINT fk_instructor_categories_category_id FOREIGN KEY (category_id)
    REFERENCES categories (id)
    ON DELETE RESTRICT
    ON UPDATE CASCADE,
  INDEX idx_instructor_categories_instructor_id (instructor_id),
  INDEX idx_instructor_categories_category_id (category_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
