import { LearningLicenseStatus, TheoryEnrollmentStatus } from '../../domain/enums';
import { ValidationError } from '../../domain/errors';
import type {
  LearningLicenseListQuery,
  TheoryClassListQuery,
  TheoryClassStatus,
  TheoryExamListQuery,
} from '../../domain/repositories';
import {
  optionalId,
  optionalString,
  parsePagedQuery,
  requireId,
  requireString,
} from './adminValidators';
import { optionalDateTime, requireDateTime } from './maintenanceValidators';

const CLASS_STATUSES: readonly TheoryClassStatus[] = [
  'scheduled',
  'in_progress',
  'completed',
  'cancelled',
];
const LICENSE_STATUSES = Object.values(LearningLicenseStatus) as string[];
const ATTENDANCE_STATUSES = Object.values(TheoryEnrollmentStatus) as string[];

const MIN_CLASS_MINUTES = 30;
const MAX_CLASS_MINUTES = 480;

function asRecord(input: unknown): Record<string, unknown> {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ValidationError('Dados inválidos.', { field: 'input' });
  }
  return input as Record<string, unknown>;
}

export function requireInt(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new ValidationError(`Informe um número inteiro entre ${min} e ${max}: ${field}.`, {
      field,
      min,
      max,
    });
  }
  return value;
}

function optionalInt(value: unknown, field: string, min: number, max: number): number | undefined {
  return value === undefined || value === null ? undefined : requireInt(value, field, min, max);
}

function classStatus(value: unknown, field = 'status'): TheoryClassStatus {
  if (typeof value !== 'string' || !CLASS_STATUSES.includes(value as TheoryClassStatus)) {
    throw new ValidationError(
      'Status de turma inválido. Use scheduled, in_progress, completed ou cancelled.',
      { field },
    );
  }
  return value as TheoryClassStatus;
}

function licenseStatus(value: unknown, field = 'status'): LearningLicenseStatus {
  if (typeof value !== 'string' || !LICENSE_STATUSES.includes(value)) {
    throw new ValidationError(
      'Status de licença inválido. Use issued, expired, cancelled ou suspended.',
      { field },
    );
  }
  return value as LearningLicenseStatus;
}

export function parseAttendanceStatus(value: unknown): TheoryEnrollmentStatus {
  if (typeof value !== 'string' || !ATTENDANCE_STATUSES.includes(value)) {
    throw new ValidationError(
      'Situação de presença inválida. Use enrolled, present, absent ou cancelled.',
      {
        field: 'attendanceStatus',
      },
    );
  }
  return value as TheoryEnrollmentStatus;
}

function classPeriod(startAt: Date, endAt: Date): void {
  const minutes = (endAt.getTime() - startAt.getTime()) / 60000;
  if (endAt.getTime() <= startAt.getTime()) {
    throw new ValidationError('A data/hora final deve ser maior que a inicial.', {
      field: 'endAt',
    });
  }
  if (minutes < MIN_CLASS_MINUTES || minutes > MAX_CLASS_MINUTES) {
    throw new ValidationError('A aula teórica deve durar entre 30 minutos e 8 horas.', {
      field: 'endAt',
      minutes,
    });
  }
}

// ---------------------------------------------------------------- turmas

export function parseClassListQuery(input: unknown): TheoryClassListQuery {
  const base = parsePagedQuery(input);
  const raw = (input ?? {}) as Record<string, unknown>;
  const from = optionalDateTime(raw.from, 'from') ?? undefined;
  const to = optionalDateTime(raw.to, 'to') ?? undefined;
  const instructorId = optionalId(raw.instructorId, 'instructorId') ?? undefined;
  return {
    ...base,
    ...(raw.status !== undefined ? { status: classStatus(raw.status) } : {}),
    ...(instructorId !== undefined ? { instructorId } : {}),
    ...(from !== undefined ? { from } : {}),
    ...(to !== undefined ? { to } : {}),
  };
}

export interface ParsedCreateClass {
  instructorId: string;
  subject: string;
  startAt: Date;
  endAt: Date;
  capacity: number | undefined;
  location: string | null;
  notes: string | null;
  confirmHoliday: boolean;
}

export function parseCreateClassInput(input: unknown): ParsedCreateClass {
  const raw = asRecord(input);
  const startAt = requireDateTime(raw.startAt, 'startAt');
  const endAt = requireDateTime(raw.endAt, 'endAt');
  classPeriod(startAt, endAt);
  return {
    instructorId: requireId(raw.instructorId, 'instructorId'),
    subject: requireString(raw.subject, 'subject', 120),
    startAt,
    endAt,
    capacity: optionalInt(raw.capacity, 'capacity', 1, 1000),
    location: optionalString(raw.location, 'location', 120) ?? null,
    notes: optionalString(raw.notes, 'notes', 1000) ?? null,
    confirmHoliday: raw.confirmHoliday === true,
  };
}

export interface ParsedUpdateClass {
  id: string;
  instructorId?: string;
  subject?: string;
  startAt?: Date;
  endAt?: Date;
  capacity?: number;
  status?: TheoryClassStatus;
  location?: string | null;
  notes?: string | null;
  confirmHoliday: boolean;
}

export function parseUpdateClassInput(input: unknown): ParsedUpdateClass {
  const raw = asRecord(input);
  const startAt = optionalDateTime(raw.startAt, 'startAt') ?? undefined;
  const endAt = optionalDateTime(raw.endAt, 'endAt') ?? undefined;
  if (startAt !== undefined && endAt !== undefined) classPeriod(startAt, endAt);
  const instructorId = optionalId(raw.instructorId, 'instructorId') ?? undefined;
  const subject =
    raw.subject === undefined ? undefined : requireString(raw.subject, 'subject', 120);
  const capacity = optionalInt(raw.capacity, 'capacity', 1, 1000);
  const location = optionalString(raw.location, 'location', 120);
  const notes = optionalString(raw.notes, 'notes', 1000);
  return {
    id: requireId(raw.id, 'id'),
    ...(instructorId !== undefined ? { instructorId } : {}),
    ...(subject !== undefined ? { subject } : {}),
    ...(startAt !== undefined ? { startAt } : {}),
    ...(endAt !== undefined ? { endAt } : {}),
    ...(capacity !== undefined ? { capacity } : {}),
    ...(raw.status !== undefined ? { status: classStatus(raw.status) } : {}),
    ...(location !== undefined ? { location } : {}),
    ...(notes !== undefined ? { notes } : {}),
    confirmHoliday: raw.confirmHoliday === true,
  };
}

export function parseEnrollInput(input: unknown): { theoryClassId: string; studentId: string } {
  const raw = asRecord(input);
  return {
    theoryClassId: requireId(raw.theoryClassId, 'theoryClassId'),
    studentId: requireId(raw.studentId, 'studentId'),
  };
}

export function parseAttendanceInput(input: unknown) {
  const raw = asRecord(input);
  return { ...parseEnrollInput(raw), status: parseAttendanceStatus(raw.attendanceStatus) };
}

// ---------------------------------------------------------------- exames

export function parseExamListQuery(input: unknown): TheoryExamListQuery {
  const base = parsePagedQuery(input);
  const studentId =
    optionalId(((input ?? {}) as Record<string, unknown>).studentId, 'studentId') ?? undefined;
  return { ...base, ...(studentId !== undefined ? { studentId } : {}) };
}

export interface ParsedCreateExam {
  studentId: string;
  score: number;
  questions: number | undefined;
  minCorrect: number | undefined;
  takenAt: Date;
  source: string;
  evidenceReference: string | null;
  notes: string | null;
}

export function parseCreateExamInput(input: unknown): ParsedCreateExam {
  const raw = asRecord(input);
  const source = optionalString(raw.source, 'source', 80);
  return {
    studentId: requireId(raw.studentId, 'studentId'),
    score: requireInt(raw.score, 'score', 0, 1000),
    questions: optionalInt(raw.questions, 'questions', 1, 1000),
    minCorrect: optionalInt(raw.minCorrect, 'minCorrect', 1, 1000),
    takenAt: requireDateTime(raw.takenAt, 'takenAt'),
    source: source ?? 'manual',
    evidenceReference: optionalString(raw.evidenceReference, 'evidenceReference', 255) ?? null,
    notes: optionalString(raw.notes, 'notes', 1000) ?? null,
  };
}

export function parseUpdateExamInput(input: unknown) {
  const raw = asRecord(input);
  const evidenceReference = optionalString(raw.evidenceReference, 'evidenceReference', 255);
  const notes = optionalString(raw.notes, 'notes', 1000);
  return {
    id: requireId(raw.id, 'id'),
    ...(evidenceReference !== undefined ? { evidenceReference } : {}),
    ...(notes !== undefined ? { notes } : {}),
  };
}

// ---------------------------------------------------------------- licenças

export function parseLicenseListQuery(input: unknown): LearningLicenseListQuery {
  const base = parsePagedQuery(input);
  const raw = (input ?? {}) as Record<string, unknown>;
  const studentId = optionalId(raw.studentId, 'studentId') ?? undefined;
  return {
    ...base,
    ...(studentId !== undefined ? { studentId } : {}),
    ...(raw.status !== undefined ? { status: licenseStatus(raw.status) } : {}),
  };
}

export interface ParsedCreateLicense {
  studentId: string;
  categoryId: string;
  licenseNumber: string | null;
  issuedAt: Date;
  expiresAt: Date | null;
  notes: string | null;
}

export function parseCreateLicenseInput(input: unknown): ParsedCreateLicense {
  const raw = asRecord(input);
  const issuedAt = requireDateTime(raw.issuedAt, 'issuedAt');
  const expiresAt = optionalDateTime(raw.expiresAt, 'expiresAt') ?? null;
  if (expiresAt !== null && expiresAt.getTime() < issuedAt.getTime()) {
    throw new ValidationError('A validade não pode ser anterior à expedição.', {
      field: 'expiresAt',
    });
  }
  return {
    studentId: requireId(raw.studentId, 'studentId'),
    categoryId: requireId(raw.categoryId, 'categoryId'),
    licenseNumber: optionalString(raw.licenseNumber, 'licenseNumber', 40) ?? null,
    issuedAt,
    expiresAt,
    notes: optionalString(raw.notes, 'notes', 1000) ?? null,
  };
}

export function parseUpdateLicenseInput(input: unknown) {
  const raw = asRecord(input);
  const licenseNumber = optionalString(raw.licenseNumber, 'licenseNumber', 40);
  const notes = optionalString(raw.notes, 'notes', 1000);
  const expiresAt = optionalDateTime(raw.expiresAt, 'expiresAt');
  return {
    id: requireId(raw.id, 'id'),
    ...(raw.status !== undefined ? { status: licenseStatus(raw.status) } : {}),
    ...(licenseNumber !== undefined ? { licenseNumber } : {}),
    ...(expiresAt !== undefined ? { expiresAt } : {}),
    ...(notes !== undefined ? { notes } : {}),
  };
}
