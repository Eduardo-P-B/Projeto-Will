import { describe, expect, it, vi } from 'vitest';
import {
  EvaluationService,
  levelFromScore,
} from '../../../src/main/application/services/engagement/EvaluationService';
import {
  NotificationService,
  formatLessonMoment,
  performanceMessage,
} from '../../../src/main/application/services/engagement/NotificationService';
import { StudentReportService } from '../../../src/main/application/services';
import { NotificationScheduler } from '../../../src/main/infrastructure/scheduler/notificationScheduler';
import { CategoryCode, LessonStatus } from '../../../src/main/domain/enums';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../src/main/domain/errors';
import type {
  CreateNotificationRecord,
  EvaluationAdminRecord,
  EvaluationAdminRepository,
  NotificationRecord,
  NotificationRepository,
  PracticalLessonRecord,
} from '../../../src/main/domain/repositories';
import { DateRange } from '../../../src/main/domain/value-objects';
import {
  fakeInstructorRepository,
  fakeLessonRepository,
  fakeStudentRepository,
  makeDetail,
  makeInstructor,
  makeStudent,
} from '../helpers/fakes';

const NOW = new Date('2026-11-27T12:00:00Z');

function fakeNotifications(overrides: Partial<NotificationRepository> = {}) {
  const created: CreateNotificationRecord[] = [];
  const repo: NotificationRepository = {
    create: async (input) => {
      created.push(input);
      return {
        id: String(created.length),
        studentId: input.studentId,
        practicalLessonId: input.practicalLessonId ?? null,
        type: input.type,
        status: 'pending',
        subject: input.subject,
        message: input.message,
        scheduledFor: input.scheduledFor ?? null,
        sentAt: null,
        readAt: null,
        createdAt: NOW,
      } as NotificationRecord;
    },
    existsForLesson: async () => false,
    deliverDue: async () => 0,
    list: async (q) => ({ items: [], page: q.page, pageSize: q.pageSize, total: 0, totalPages: 1 }),
    markRead: async () => true,
    countUnread: async () => 0,
    ...overrides,
  };
  return { repo, created };
}

const upcomingLesson: PracticalLessonRecord = {
  id: 'l1',
  studentId: 's1',
  instructorId: 'i1',
  vehicleId: 'v1',
  category: CategoryCode.B,
  status: LessonStatus.Scheduled,
  period: new DateRange(new Date('2026-11-28T10:00:00Z'), new Date('2026-11-28T11:00:00Z')),
};

describe('NotificationService - RN-11 lembrete 1 dia antes', () => {
  it('cria um lembrete por aula das próximas 24 h e entrega os vencidos', async () => {
    const { repo, created } = fakeNotifications({ deliverDue: async () => 1 });
    const lessons = fakeLessonRepository({
      listScheduledBetween: async () => [upcomingLesson],
      findDetailById: async () => makeDetail(),
    });
    const service = new NotificationService(
      { notifications: repo, lessons, students: fakeStudentRepository() },
      () => NOW,
    );
    const result = await service.runCycle();
    expect(result).toEqual({ created: 1, delivered: 1 });
    expect(created[0]).toMatchObject({
      studentId: 's1',
      practicalLessonId: 'l1',
      type: 'reminder',
    });
    expect(created[0]?.scheduledFor?.toISOString()).toBe('2026-11-27T10:00:00.000Z');
    expect(created[0]?.message).toContain('Instrutor Teste');
  });

  it('é idempotente: aula que já tem lembrete não gera outro', async () => {
    const { repo, created } = fakeNotifications({ existsForLesson: async () => true });
    const lessons = fakeLessonRepository({ listScheduledBetween: async () => [upcomingLesson] });
    const service = new NotificationService(
      { notifications: repo, lessons, students: fakeStudentRepository() },
      () => NOW,
    );
    expect((await service.runCycle()).created).toBe(0);
    expect(created).toHaveLength(0);
  });

  it('formata data no fuso de São Paulo', () => {
    expect(formatLessonMoment(new Date('2026-11-28T15:30:00Z'))).toContain('12:30');
  });
});

describe('NotificationService - mensagens e leitura', () => {
  it('mensagem muda conforme o desempenho', () => {
    expect(performanceMessage('excellent', 9.5).message).toContain('Parabéns');
    expect(performanceMessage('needs_attention', 3).message).toContain('reforço');
    expect(performanceMessage('good', 7.5).message).toContain('7,5');
  });

  it('avisa remarcação individual e em lote', async () => {
    const { repo, created } = fakeNotifications();
    const service = new NotificationService(
      { notifications: repo, lessons: fakeLessonRepository(), students: fakeStudentRepository() },
      () => NOW,
    );
    await service.notifyRescheduled(
      makeDetail(),
      makeDetail({
        id: 'l2',
        period: new DateRange(new Date('2026-12-01T10:00:00Z'), new Date('2026-12-01T11:00:00Z')),
      }),
    );
    await service.notifyBatchRescheduled([upcomingLesson], 'Risco de alagamento.');
    expect(created.map((c) => c.type)).toEqual(['reschedule', 'reschedule']);
    expect(created[1]?.message).toContain('Risco de alagamento');
  });

  it('aluno só lista entregues das próprias notificações; instrutor recebe lista vazia', async () => {
    const list = vi.fn(async (q) => ({
      items: [],
      page: q.page,
      pageSize: q.pageSize,
      total: 0,
      totalPages: 1,
    }));
    const { repo } = fakeNotifications({ list });
    const service = new NotificationService(
      {
        notifications: repo,
        lessons: fakeLessonRepository(),
        students: fakeStudentRepository(makeStudent(), makeStudent({ id: 's7' })),
      },
      () => NOW,
    );
    await service.list({ id: 'u1', role: 'student' }, { studentId: 'outro' });
    expect(list.mock.calls[0]?.[0]).toMatchObject({ studentId: 's7', deliveredOnly: true });
    await service.list({ id: 'u2', role: 'instructor' }, {});
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('markRead respeita o dono e informa inexistente', async () => {
    const markRead = vi.fn(async (_id: string, _at: Date, _studentId?: string) => true);
    const { repo } = fakeNotifications({ markRead });
    const service = new NotificationService(
      {
        notifications: repo,
        lessons: fakeLessonRepository(),
        students: fakeStudentRepository(makeStudent(), makeStudent({ id: 's7' })),
      },
      () => NOW,
    );
    await service.markRead({ id: 'u1', role: 'student' }, '5');
    expect(markRead.mock.calls[0]?.[2]).toBe('s7');
    await expect(service.markRead({ id: 'u2', role: 'instructor' }, '5')).rejects.toThrow(
      ForbiddenError,
    );
    const missing = new NotificationService(
      {
        notifications: fakeNotifications({ markRead: async () => false }).repo,
        lessons: fakeLessonRepository(),
        students: fakeStudentRepository(),
      },
      () => NOW,
    );
    await expect(missing.markRead({ id: 'u3', role: 'admin' }, '5')).rejects.toThrow(NotFoundError);
  });
});

describe('NotificationScheduler', () => {
  it('não lança e ignora ciclos sobrepostos', async () => {
    let release: () => void = () => undefined;
    const runCycle = vi.fn(
      () =>
        new Promise<{ created: number; delivered: number }>((resolve) => {
          release = () => resolve({ created: 0, delivered: 0 });
        }),
    );
    const scheduler = new NotificationScheduler({ runCycle } as never, 1000, () => undefined);
    const first = scheduler.tick();
    await scheduler.tick();
    expect(runCycle).toHaveBeenCalledTimes(1);
    release();
    await first;
    const failing = new NotificationScheduler(
      {
        runCycle: async () => {
          throw new Error('db fora');
        },
      } as never,
      1000,
      () => undefined,
    );
    await expect(failing.tick()).resolves.toBeUndefined();
  });
});

describe('EvaluationService', () => {
  const completed = makeDetail({ status: LessonStatus.Completed });

  function build(
    options: {
      lesson?: ReturnType<typeof makeDetail> | null;
      exists?: boolean;
      byUser?: ReturnType<typeof makeInstructor> | null;
      onEvaluated?: (...a: never[]) => Promise<void>;
    } = {},
  ) {
    const create = vi.fn(
      async (i) =>
        ({
          id: 'ev1',
          studentName: 'Aluno',
          instructorName: 'Instrutor',
          ...i,
          practicalLessonId: i.practicalLessonId,
        }) as unknown as EvaluationAdminRecord,
    );
    const evaluations: EvaluationAdminRepository = {
      create,
      existsForLesson: async () => options.exists ?? false,
      list: async (q) => ({
        items: [],
        page: q.page,
        pageSize: q.pageSize,
        total: 0,
        totalPages: 1,
      }),
    };
    const students = fakeStudentRepository(makeStudent(), makeStudent({ id: 's1' }));
    const lessons = fakeLessonRepository({
      findDetailById: async () => (options.lesson === undefined ? completed : options.lesson),
    });
    const report = new StudentReportService({
      students,
      lessons,
      evaluations: {
        listByStudent: async () => [
          { id: 'e1', studentId: 's1', score: 8, notes: 'Boa', evaluatedAt: NOW },
        ],
      },
      theoryClasses: {
        findById: async () => null,
        save: async () => undefined,
        countEnrollmentsByStudent: async () => 1,
      },
    });
    const onEvaluated = vi.fn(
      async (_s: string, _l: string, _lvl: string, _sc: number) => undefined,
    );
    const service = new EvaluationService(
      {
        evaluations,
        lessons,
        students,
        instructors: fakeInstructorRepository(
          makeInstructor(),
          options.byUser === undefined ? makeInstructor({ id: 'i1' }) : options.byUser,
        ),
        report,
        onEvaluated: (options.onEvaluated as never) ?? (onEvaluated as never),
      },
      () => NOW,
    );
    return { service, create, onEvaluated };
  }

  const admin = { id: 'u-a', role: 'admin' as const };
  const instructor = { id: 'u-i', role: 'instructor' as const };
  const student = { id: 'u-s', role: 'student' as const };

  it('níveis por faixa de nota', () => {
    expect([9.5, 7, 5, 4.9].map(levelFromScore)).toEqual([
      'excellent',
      'good',
      'regular',
      'needs_attention',
    ]);
  });

  it('avalia aula realizada, deriva aluno/instrutor/nível da aula e dispara a notificação', async () => {
    const { service, create, onEvaluated } = build();
    const result = await service.create(instructor, {
      lessonId: 'l1',
      score: 8.04,
      strengths: 'Baliza',
    });
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      studentId: 's1',
      instructorId: 'i1',
      score: 8,
      performanceLevel: 'good',
      strengths: 'Baliza',
    });
    expect(onEvaluated).toHaveBeenCalledWith('s1', 'l1', 'good', 8);
    expect(result.id).toBe('ev1');
  });

  it('só avalia aula realizada, uma vez, e instrutor só avalia as próprias', async () => {
    await expect(
      build({ lesson: makeDetail({ status: LessonStatus.Scheduled }) }).service.create(admin, {
        lessonId: 'l1',
        score: 8,
      }),
    ).rejects.toThrow(BusinessRuleError);
    await expect(
      build({ exists: true }).service.create(admin, { lessonId: 'l1', score: 8 }),
    ).rejects.toThrow(ConflictError);
    await expect(
      build({ byUser: makeInstructor({ id: 'outro' }) }).service.create(instructor, {
        lessonId: 'l1',
        score: 8,
      }),
    ).rejects.toThrow(ForbiddenError);
    await expect(
      build({ lesson: null }).service.create(admin, { lessonId: 'l1', score: 8 }),
    ).rejects.toThrow(NotFoundError);
    await expect(build().service.create(student, { lessonId: 'l1', score: 8 })).rejects.toThrow(
      ForbiddenError,
    );
  });

  it('valida a nota (0 a 10)', async () => {
    await expect(build().service.create(admin, { lessonId: 'l1', score: 11 })).rejects.toThrow(
      ValidationError,
    );
    await expect(build().service.create(admin, { lessonId: 'l1', score: 'x' })).rejects.toThrow(
      ValidationError,
    );
  });

  it('falha ao notificar não desfaz a avaliação', async () => {
    const { service } = build({
      onEvaluated: async () => {
        throw new Error('x');
      },
    });
    await expect(service.create(admin, { lessonId: 'l1', score: 6 })).resolves.toMatchObject({
      id: 'ev1',
    });
  });

  it('relatório RN-12: aluno vê o próprio, admin escolhe, instrutor é barrado', async () => {
    const { service } = build();
    const own = await service.studentReport(student, 'qualquer');
    expect(own).toMatchObject({
      studentId: 's1',
      studentName: 'Aluno',
      theoryEnrollments: { total: 1 },
    });
    expect(own.notes).toContain('Boa');
    expect((await service.studentReport(admin, 's1')).studentId).toBe('s1');
    await expect(service.studentReport(admin, undefined)).rejects.toThrow(ValidationError);
    await expect(service.studentReport(instructor, 's1')).rejects.toThrow(ForbiddenError);
  });
});
