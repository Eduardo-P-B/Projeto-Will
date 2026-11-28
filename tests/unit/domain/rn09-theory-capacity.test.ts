import { describe, expect, it } from 'vitest';
import { BusinessRuleError } from '../../../src/main/domain/errors';
import { TheoryClassCapacityRule } from '../../../src/main/domain/rules';
import { TheoryClass } from '../../../src/main/domain/entities';
import { DateRange } from '../../../src/main/domain/value-objects';

describe('RN-09 - capacidade de turma teórica', () => {
  it('bloqueia matrícula quando turma atinge 15 alunos', () => {
    const rule = new TheoryClassCapacityRule();
    expect(() => rule.evaluate({ enrolledCount: 15, capacity: 15 })).toThrow(BusinessRuleError);
  });

  it('permite matrícula até o limite', () => {
    const rule = new TheoryClassCapacityRule();
    expect(() => rule.evaluate({ enrolledCount: 14, capacity: 15 })).not.toThrow();
  });

  it('entidade TheoryClass impede exceder capacidade', () => {
    const theoryClass = new TheoryClass({
      id: 't1',
      instructorId: 'i1',
      capacity: 2,
      period: new DateRange(new Date('2026-11-26T10:00:00Z'), new Date('2026-11-26T12:00:00Z')),
      enrolledStudentIds: ['s1', 's2'],
    });
    expect(() => theoryClass.enroll('s3')).toThrow('lotada');
  });
});
