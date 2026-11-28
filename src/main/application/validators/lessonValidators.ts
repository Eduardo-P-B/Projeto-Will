import { ValidationError } from '../../domain/errors';
import { LessonStatus } from '../../domain/enums';
import type { PracticalLessonListQuery } from '../../domain/repositories';
import { optionalId, optionalString, parsePagedQuery, requireId } from './adminValidators';
import { optionalDateTime, requireDateTime } from './maintenanceValidators';

const LESSON_STATUSES: readonly LessonStatus[] = [
  LessonStatus.Scheduled,
  LessonStatus.InProgress,
  LessonStatus.Completed,
  LessonStatus.Cancelled,
  LessonStatus.Rescheduled,
];

/** Status que o endpoint `lessons:update-status` pode aplicar. */
const UPDATABLE_LESSON_STATUSES: readonly LessonStatus[] = [
  LessonStatus.InProgress,
  LessonStatus.Completed,
  LessonStatus.Cancelled,
];

export function requireLessonStatus(value: unknown, field = 'status'): LessonStatus {
  if (typeof value !== 'string' || !LESSON_STATUSES.includes(value as LessonStatus)) {
    throw new ValidationError(
      'Status de aula inválido. Use scheduled, in_progress, completed, cancelled ou rescheduled.',
      { field, allowed: LESSON_STATUSES },
    );
  }
  return value as LessonStatus;
}

export function requireUpdatableLessonStatus(value: unknown, field = 'status'): LessonStatus {
  if (typeof value !== 'string' || !UPDATABLE_LESSON_STATUSES.includes(value as LessonStatus)) {
    throw new ValidationError(
      'Status de destino inválido. Use in_progress, completed ou cancelled.',
      { field, allowed: UPDATABLE_LESSON_STATUSES },
    );
  }
  return value as LessonStatus;
}

export function parseLessonListQuery(input: unknown): PracticalLessonListQuery {
  const base = parsePagedQuery(input);
  const raw = (input ?? {}) as Record<string, unknown>;

  const from = optionalDateTime(raw.from, 'from') ?? undefined;
  const to = optionalDateTime(raw.to, 'to') ?? undefined;
  if (from !== undefined && to !== undefined && from.getTime() > to.getTime()) {
    throw new ValidationError('O início do período não pode ser posterior ao fim.', {
      field: 'from',
    });
  }

  const instructorId = optionalId(raw.instructorId, 'instructorId') ?? undefined;
  const vehicleId = optionalId(raw.vehicleId, 'vehicleId') ?? undefined;
  const studentId = optionalId(raw.studentId, 'studentId') ?? undefined;
  const status = raw.status === undefined ? undefined : requireLessonStatus(raw.status, 'status');

  return {
    ...base,
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
    ...(instructorId !== undefined ? { instructorId } : {}),
    ...(vehicleId !== undefined ? { vehicleId } : {}),
    ...(studentId !== undefined ? { studentId } : {}),
    ...(status !== undefined ? { status } : {}),
  };
}

/** Período de agendamento/remarcação: início e fim obrigatórios e fim > início. */
export function parseLessonPeriod(startAtValue: unknown, endAtValue: unknown): {
  startAt: Date;
  endAt: Date;
} {
  const startAt = requireDateTime(startAtValue, 'startAt');
  const endAt = requireDateTime(endAtValue, 'endAt');
  if (endAt.getTime() <= startAt.getTime()) {
    throw new ValidationError('A data/hora final deve ser maior que a inicial.', {
      field: 'endAt',
    });
  }
  return { startAt, endAt };
}

const MIN_LESSON_MINUTES = 30;
const MAX_LESSON_MINUTES = 240;

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('Dados inválidos.', { field: 'input' });
  }
  return input as Record<string, unknown>;
}

/** Período de aula: fim > início, duração entre 30 min e 4 h. */
export function parseLessonSlot(startAtValue: unknown, endAtValue: unknown): { startAt: Date; endAt: Date } {
  const { startAt, endAt } = parseLessonPeriod(startAtValue, endAtValue);
  const minutes = (endAt.getTime() - startAt.getTime()) / 60000;
  if (minutes < MIN_LESSON_MINUTES || minutes > MAX_LESSON_MINUTES) {
    throw new ValidationError('A aula deve durar entre 30 minutos e 4 horas.', { field: 'endAt', minutes });
  }
  return { startAt, endAt };
}

export interface ParsedScheduleLesson {
  studentId: string;
  instructorId: string;
  vehicleId: string;
  categoryId: string;
  startAt: Date;
  endAt: Date;
  notes?: string;
  confirmWeatherUnavailable: boolean;
}

export function parseScheduleLessonInput(input: unknown): ParsedScheduleLesson {
  const raw = asRecord(input);
  const { startAt, endAt } = parseLessonSlot(raw.startAt, raw.endAt);
  const notes = optionalString(raw.notes, 'notes', 1000);
  return {
    studentId: requireId(raw.studentId, 'studentId'),
    instructorId: requireId(raw.instructorId, 'instructorId'),
    vehicleId: requireId(raw.vehicleId, 'vehicleId'),
    categoryId: requireId(raw.categoryId, 'categoryId'),
    startAt,
    endAt,
    ...(typeof notes === 'string' ? { notes } : {}),
    confirmWeatherUnavailable: raw.confirmWeatherUnavailable === true,
  };
}

export interface ParsedRescheduleLesson {
  id: string;
  startAt: Date;
  endAt: Date;
  reason?: string;
  confirmWeatherUnavailable: boolean;
}

export function parseRescheduleLessonInput(input: unknown): ParsedRescheduleLesson {
  const raw = asRecord(input);
  const { startAt, endAt } = parseLessonSlot(raw.startAt, raw.endAt);
  const reason = optionalString(raw.reason, 'reason', 255);
  return {
    id: requireId(raw.id, 'id'),
    startAt,
    endAt,
    ...(typeof reason === 'string' ? { reason } : {}),
    confirmWeatherUnavailable: raw.confirmWeatherUnavailable === true,
  };
}

export interface ParsedUpdateLessonStatus {
  id: string;
  status: LessonStatus;
  reason?: string;
}

export function parseUpdateLessonStatusInput(input: unknown): ParsedUpdateLessonStatus {
  const raw = asRecord(input);
  const reason = optionalString(raw.reason, 'reason', 255);
  return {
    id: requireId(raw.id, 'id'),
    status: requireUpdatableLessonStatus(raw.status),
    ...(typeof reason === 'string' ? { reason } : {}),
  };
}
