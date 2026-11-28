-- Seed: 008_maintenances.sql
-- Objetivo: manutencoes de demonstracao (idempotente).

INSERT INTO maintenances (id, vehicle_id, type, description, status, start_at, end_at, cost, notes)
VALUES
  (
    1, 3, 'preventive', 'Revisao preventiva programada do caminhao de instrucao.',
    'in_progress', '2026-11-20 08:00:00.000', '2026-11-27 18:00:00.000', 2500.00,
    'Veiculo indisponivel para aulas ate conclusao.'
  ),
  (
    2, 1, 'inspection', 'Inspecao de rotina antes do ciclo de aulas.',
    'completed', '2026-10-01 12:00:00.000', '2026-10-01 15:00:00.000', 300.00,
    'Sem pendencias.'
  )
ON DUPLICATE KEY UPDATE
  vehicle_id = VALUES(vehicle_id),
  type = VALUES(type),
  description = VALUES(description),
  status = VALUES(status),
  start_at = VALUES(start_at),
  end_at = VALUES(end_at),
  cost = VALUES(cost),
  notes = VALUES(notes),
  updated_at = CURRENT_TIMESTAMP(3);
