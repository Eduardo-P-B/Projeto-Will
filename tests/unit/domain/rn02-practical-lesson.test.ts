import { describe, expect, it } from 'vitest';
import { CategoryCode, LessonStatus } from '../../../src/main/domain/enums';
import { ValidationError } from '../../../src/main/domain/errors';
import { PracticalLesson } from '../../../src/main/domain/entities';
import { DateRange } from '../../../src/main/domain/value-objects';

describe('RN-02 - aula prática individual', () => {
  it('cria aula prática com exatamente 1 aluno, 1 instrutor e 1 veículo', () => {
    const lesson = new PracticalLesson({
      id: 'l1',
      studentId: 's1',
      instructorId: 'i1',
      vehicleId: 'v1',
      category: CategoryCode.B,
      period: new DateRange(new Date('2026-11-26T10:00:00Z'), new Date('2026-11-26T11:00:00Z')),
    });
    expect(lesson.props.studentId).toBe('s1');
    expect(lesson.props.instructorId).toBe('i1');
    expect(lesson.props.vehicleId).toBe('v1');
    expect(lesson.status).toBe(LessonStatus.Scheduled);
  });

  it('rejeita aula sem aluno/instrutor/veículo', () => {
    const period = new DateRange(new Date('2026-11-26T10:00:00Z'), new Date('2026-11-26T11:00:00Z'));
    expect(() => new PracticalLesson({ id: 'l1', studentId: '', instructorId: 'i1', vehicleId: 'v1', category: CategoryCode.B, period })).toThrow(ValidationError);
    expect(() => new PracticalLesson({ id: 'l1', studentId: 's1', instructorId: '', vehicleId: 'v1', category: CategoryCode.B, period })).toThrow(ValidationError);
    expect(() => new PracticalLesson({ id: 'l1', studentId: 's1', instructorId: 'i1', vehicleId: '', category: CategoryCode.B, period })).toThrow(ValidationError);
  });
});
