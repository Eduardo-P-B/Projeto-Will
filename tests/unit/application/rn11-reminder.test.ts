import { describe, expect, it } from 'vitest';
import { CategoryCode, LessonStatus } from '../../../src/main/domain/enums';
import { LessonReminderService } from '../../../src/main/application/services';
import { DateRange } from '../../../src/main/domain/value-objects';
import { fakeLessonRepository } from '../helpers/fakes';

describe('RN-11 - lembrete 1 dia antes', () => {
  it('lista aulas agendadas do dia seguinte com notifyAt 24h antes', async () => {
    const lessons = [
      {
        id: 'l1',
        studentId: 's1',
        instructorId: 'i1',
        vehicleId: 'v1',
        category: CategoryCode.B,
        status: LessonStatus.Scheduled,
        period: new DateRange(new Date('2026-11-27T10:00:00Z'), new Date('2026-11-27T11:00:00Z')),
      },
    ];
    const service = new LessonReminderService(fakeLessonRepository({ listScheduledBetween: async () => lessons }), {
      now: () => new Date('2026-11-26T12:00:00Z'),
    });

    const reminders = await service.listRemindersForNextDay();
    expect(reminders).toHaveLength(1);
    expect(reminders[0]).toMatchObject({ lessonId: 'l1', studentId: 's1' });
    expect(reminders[0]?.notifyAt).toBe('2026-11-26T10:00:00.000Z');
  });
});
