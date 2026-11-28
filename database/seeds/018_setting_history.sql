-- Seed: 018_setting_history.sql
-- Objetivo: historico inicial de parametros (idempotente).

INSERT INTO setting_history (
  id, setting_id, old_value_text, new_value_text, changed_by_user_id, change_reason, changed_at
)
VALUES
  (
    1, 6, NULL, '15', 1,
    'Carga inicial do parametro de capacidade de turma (RN-09).',
    '2026-11-26 12:00:00.000'
  ),
  (
    2, 7, NULL, '24', 1,
    'Carga inicial do parametro de lembrete (RN-11).',
    '2026-11-26 12:00:00.000'
  )
ON DUPLICATE KEY UPDATE
  setting_id = VALUES(setting_id),
  old_value_text = VALUES(old_value_text),
  new_value_text = VALUES(new_value_text),
  changed_by_user_id = VALUES(changed_by_user_id),
  change_reason = VALUES(change_reason),
  changed_at = VALUES(changed_at),
  updated_at = CURRENT_TIMESTAMP(3);
