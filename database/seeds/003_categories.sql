-- Seed: 003_categories.sql
-- Objetivo: categorias de habilitacao/veiculo (idempotente).

INSERT INTO categories (id, code, name, description, is_active)
VALUES
  (1, 'A', 'Categoria A', 'Motocicletas e similares', 1),
  (2, 'B', 'Categoria B', 'Automoveis de passeio', 1),
  (3, 'C', 'Categoria C', 'Veiculos de carga', 1),
  (4, 'D', 'Categoria D', 'Transporte de passageiros', 1),
  (5, 'E', 'Categoria E', 'Combinacao de veiculos', 1),
  (6, 'AB', 'Categoria AB', 'Conducao combinada A e B', 1),
  (7, 'ACC', 'ACC', 'Ciclomotor', 1)
ON DUPLICATE KEY UPDATE
  code = VALUES(code),
  name = VALUES(name),
  description = VALUES(description),
  is_active = VALUES(is_active),
  updated_at = CURRENT_TIMESTAMP(3);
