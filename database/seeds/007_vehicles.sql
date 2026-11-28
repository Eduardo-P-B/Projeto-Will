-- Seed: 007_vehicles.sql
-- Objetivo: veiculos de demonstracao (idempotente).

INSERT INTO vehicles (id, category_id, plate, brand, model, model_year, color, status, fipe_code, fipe_value, deleted_at)
VALUES
  (1, 2, 'ABC1D23', 'Fiat', 'Argo 1.0', 2023, 'Prata', 'available', NULL, 65000.00, NULL),
  (2, 1, 'DEF4G56', 'Honda', 'CG 160', 2022, 'Vermelha', 'available', NULL, 16000.00, NULL),
  (3, 3, 'HIJ7K89', 'Volkswagen', 'Delivery 11.180', 2021, 'Branco', 'maintenance', NULL, 180000.00, NULL)
ON DUPLICATE KEY UPDATE
  category_id = VALUES(category_id),
  plate = VALUES(plate),
  brand = VALUES(brand),
  model = VALUES(model),
  model_year = VALUES(model_year),
  color = VALUES(color),
  status = VALUES(status),
  fipe_code = VALUES(fipe_code),
  fipe_value = VALUES(fipe_value),
  deleted_at = VALUES(deleted_at),
  updated_at = CURRENT_TIMESTAMP(3);
