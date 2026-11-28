-- Migration: 013_create_notifications.sql
-- Objetivo: criar registro de notificações enviadas ao aluno/usuário.
-- Referência: ADR-002, RN-11
-- Data: 2026-11-26

CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  student_id BIGINT UNSIGNED NULL,
  user_id BIGINT UNSIGNED NULL,
  practical_lesson_id BIGINT UNSIGNED NULL,
  type ENUM('reminder', 'performance', 'reschedule', 'general') NOT NULL,
  channel ENUM('in_app', 'email', 'sms', 'whatsapp') NOT NULL DEFAULT 'in_app',
  status ENUM('pending', 'sent', 'failed', 'cancelled') NOT NULL DEFAULT 'pending',
  subject VARCHAR(160) NULL,
  message TEXT NOT NULL,
  scheduled_for DATETIME(3) NULL,
  sent_at DATETIME(3) NULL,
  read_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_notifications_sent_after_schedule CHECK (
    scheduled_for IS NULL OR sent_at IS NULL OR sent_at >= scheduled_for
  ),
  CONSTRAINT fk_notifications_student_id FOREIGN KEY (student_id)
    REFERENCES students (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT fk_notifications_user_id FOREIGN KEY (user_id)
    REFERENCES users (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT fk_notifications_practical_lesson_id FOREIGN KEY (practical_lesson_id)
    REFERENCES practical_lessons (id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  INDEX idx_notifications_student_sent (student_id, sent_at),
  INDEX idx_notifications_user_sent (user_id, sent_at),
  INDEX idx_notifications_status_schedule (status, scheduled_for),
  INDEX idx_notifications_lesson_id (practical_lesson_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
