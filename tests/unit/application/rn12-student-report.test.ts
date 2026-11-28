import { describe, expect, it } from 'vitest';
import { CategoryCode, LessonStatus } from '../../../src/main/domain/enums';
import { StudentReportService } from '../../../src/main/application/services';
import { DateRange } from '../../../src/main/domain/value-objects';
import { fakeLessonRepository, fakeStudentRepository } from '../helpers/fakes';

describe('RN-12 - relatório individual por aluno', () => {
  it('agrega práticas, teóricas, avaliações e observações', async () => {
    const service = new StudentReportService({
      students: fakeStudentRepository(),
      lessons: fakeLessonRepository({
        listByStudent: async () => [
          { id: 'l1', studentId: 's1', instructorId: 'i1', vehicleId: 'v1', category: CategoryCode.B, status: LessonStatus.Completed, period: new DateRange(new Date('2026-11-20T10:00:00Z'), new Date('2026-11-20T11:00:00Z')) },
          { id: 'l2', studentId: 's1', instructorId: 'i1', vehicleId: 'v1', category: CategoryCode.B, status: LessonStatus.Scheduled, period: new DateRange(new Date('2026-11-28T10:00:00Z'), new Date('2026-11-28T11:00:00Z')) },
        ],
      }),
      evaluations: {
        listByStudent: async () => [
          { id: 'e1', studentId: 's1', score: 8, notes: 'Boa evolução', evaluatedAt: new Date('2026-11-20T12:00:00Z') },
        ],
      },
      theoryClasses: {
        findById: async () => null,
        save: async () => undefined,
        countEnrollmentsByStudent: async () => 2,
      },
    });

    const report = await service.execute('s1');
    expect(report.practicalLessons).toEqual({ total: 2, completed: 1, cancelled: 0, scheduled: 1 });
    expect(report.theoryEnrollments.total).toBe(2);
    expect(report.evaluations[0]?.notes).toBe('Boa evolução');
    expect(report.notes).toContain('Boa evolução');
  });
});
