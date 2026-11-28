import { ValidationError } from '../../domain/errors';
import type { EvaluationListQuery, NotificationListQuery } from '../../domain/repositories';
import { optionalId, optionalString, parsePagedQuery, requireId } from './adminValidators';

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('Dados inválidos.', { field: 'input' });
  }
  return input as Record<string, unknown>;
}

export function parseNotificationListQuery(input: unknown): NotificationListQuery {
  const base = parsePagedQuery(input);
  const raw = (input ?? {}) as Record<string, unknown>;
  return { ...base, ...(raw.unreadOnly === true ? { unreadOnly: true } : {}) };
}

export function parseEvaluationListQuery(input: unknown): EvaluationListQuery {
  const base = parsePagedQuery(input);
  const studentId =
    optionalId(((input ?? {}) as Record<string, unknown>).studentId, 'studentId') ?? undefined;
  return { ...base, ...(studentId !== undefined ? { studentId } : {}) };
}

export interface ParsedCreateEvaluation {
  lessonId: string;
  score: number;
  strengths: string | null;
  weaknesses: string | null;
  notes: string | null;
}

export function parseCreateEvaluationInput(input: unknown): ParsedCreateEvaluation {
  const raw = asRecord(input);
  const score = raw.score;
  if (typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > 10) {
    throw new ValidationError('A nota deve estar entre 0 e 10.', { field: 'score' });
  }
  return {
    lessonId: requireId(raw.lessonId, 'lessonId'),
    score: Math.round(score * 10) / 10,
    strengths: optionalString(raw.strengths, 'strengths', 1000) ?? null,
    weaknesses: optionalString(raw.weaknesses, 'weaknesses', 1000) ?? null,
    notes: optionalString(raw.notes, 'notes', 1000) ?? null,
  };
}
