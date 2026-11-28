import { describe, expect, it } from 'vitest';
import { CategoryCode, LessonStatus } from '../../../src/main/domain/enums';
import { ConflictError } from '../../../src/main/domain/errors';
import { ScheduleConflictRule } from '../../../src/main/domain/rules';
import { DateRange } from '../../../src/main/domain/value-objects';

const period = (start: string, end: string) => new DateRange(new Date(start), new Date(end));
const lesson = (id: string, overrides: Partial<{ status: LessonStatus; start: string; end: string }> = {}) => ({
  id,
  studentId: 's1',
  instructorId: 'i1',
  vehicleId: 'v1',
  category: CategoryCode.B,
  status: overrides.status ?? LessonStatus.Scheduled,
  period: period(overrides.start ?? '2026-11-26T10:00:00Z', overrides.end ?? '2026-11-26T11:00:00Z'),
});

describe('RN-05 - conflito de horário', () => {
  const rule = new ScheduleConflictRule();

  it('detecta conflito de instrutor', () => {
    expect(() =>
      rule.evaluate({
        period: period('2026-11-26T10:30:00Z', '2026-11-26T11:30:00Z'),
        instructorLessons: [lesson('l1')],
        vehicleLessons: [],
        studentLessons: [],
      }),
    ).toThrow(ConflictError);
  });

  it('detecta conflito de veículo', () => {
    expect(() =>
      rule.evaluate({
        period: period('2026-11-26T10:30:00Z', '2026-11-26T11:30:00Z'),
        instructorLessons: [],
        vehicleLessons: [lesson('l1')],
        studentLessons: [],
      }),
    ).toThrow(ConflictError);
  });

  it('detecta conflito de aluno', () => {
    expect(() =>
      rule.evaluate({
        period: period('2026-11-26T10:30:00Z', '2026-11-26T11:30:00Z'),
        instructorLessons: [],
        vehicleLessons: [],
        studentLessons: [lesson('l1')],
      }),
    ).toThrow(ConflictError);
  });

  it('permite várias aulas no mesmo dia sem sobreposição', () => {
    expect(() =>
      rule.evaluate({
        period: period('2026-11-26T11:00:00Z', '2026-11-26T12:00:00Z'),
        instructorLessons: [lesson('l1', { end: '2026-11-26T11:00:00Z' })],
        vehicleLessons: [],
        studentLessons: [],
      }),
    ).not.toThrow();
  });

  it('ignora aulas canceladas/remarcadas', () => {
    expect(() =>
      rule.evaluate({
        period: period('2026-11-26T10:30:00Z', '2026-11-26T11:30:00Z'),
        instructorLessons: [lesson('l1', { status: LessonStatus.Cancelled })],
        vehicleLessons: [lesson('l2', { status: LessonStatus.Rescheduled })],
        studentLessons: [],
      }),
    ).not.toThrow();
  });
});
