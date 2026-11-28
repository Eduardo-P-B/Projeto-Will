-- Seed: 017_settings.sql
-- Objetivo: parametros iniciais de configuracao (idempotente).
-- Observacao: escopos federal nao sao editaveis pela UI (ADR-009). Nao inclui UF estadual especifica (R-19).

INSERT INTO settings (
  id, setting_key, scope, uf, value_type, value_text, description, legal_reference, is_editable_by_ui, updated_by_user_id
)
VALUES
  (
    1, 'theory.exam.minCorrect', 'federal', NULL, 'integer', '20',
    'Minimo de acertos para aprovacao no exame teorico (piso federal).',
    'Res. CONTRAN 1.020/2025, arts. 33-34', 0, NULL
  ),
  (
    2, 'theory.exam.questions', 'federal', NULL, 'integer', '30',
    'Quantidade de questoes do exame teorico (referencia federal).',
    'Res. CONTRAN 1.020/2025, art. 33', 0, NULL
  ),
  (
    3, 'practical.minHours.firstHabilitation.A', 'federal', NULL, 'integer', '2',
    'Carga horaria pratica minima para primeira habilitacao A (piso federal).',
    'Res. CONTRAN 1.020/2025, art. 38', 0, NULL
  ),
  (
    4, 'practical.minHours.firstHabilitation.B', 'federal', NULL, 'integer', '2',
    'Carga horaria pratica minima para primeira habilitacao B (piso federal).',
    'Res. CONTRAN 1.020/2025, art. 38', 0, NULL
  ),
  (
    5, 'practical.minHours.change.CDE', 'federal', NULL, 'integer', '10',
    'Carga horaria pratica minima para mudanca C/D/E (piso federal).',
    'Res. CONTRAN 1.020/2025, art. 57', 0, NULL
  ),
  (
    6, 'theory.class.maxStudents', 'client', NULL, 'integer', '15',
    'Capacidade maxima de turma teorica (regra do cliente/RN-09).',
    'RN-09; Res. CONTRAN 1.020/2025, art. 119, I (sala compativel)', 1, 1
  ),
  (
    7, 'scheduling.reminderHoursBefore', 'project', NULL, 'integer', '24',
    'Antecedencia padrao para lembrete de aula (RN-11).',
    'RN-11', 1, 1
  ),
  (
    8, 'weather.rainProbabilityBlockMotorcycle', 'client', NULL, 'integer', '70',
    'Limiar de probabilidade de chuva para bloquear aula de moto (politica cliente).',
    'RN-06', 1, 1
  )
ON DUPLICATE KEY UPDATE
  setting_key = VALUES(setting_key),
  scope = VALUES(scope),
  uf = VALUES(uf),
  value_type = VALUES(value_type),
  value_text = VALUES(value_text),
  description = VALUES(description),
  legal_reference = VALUES(legal_reference),
  is_editable_by_ui = VALUES(is_editable_by_ui),
  updated_by_user_id = VALUES(updated_by_user_id),
  updated_at = CURRENT_TIMESTAMP(3);
