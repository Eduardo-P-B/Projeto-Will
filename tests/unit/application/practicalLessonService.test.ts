import { describe, expect, it, vi } from 'vitest';
import {
  PracticalLessonService,
  type LessonActor,
} from '../../../src/main/application/services/lessons/PracticalLessonService';
import { SchedulePracticalLessonService } from '../../../src/main/application/services';
import { LessonStatus, WeatherCondition } from '../../../src/main/domain/enums';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../src/main/domain/errors';
import type {
  CategoryAdminRecord,
  LessonStatusChange,
  PracticalLessonDraft,
} from '../../../src/main/domain/repositories';
import { DateRange } from '../../../src/main/domain/value-objects';
import {
  detailFromDraft,
  fakeInstructorRepository,
  fakeLessonRepository,
  fakeStudentRepository,
  fakeVehicleRepository,
  fakeWeather,
  makeDetail,
  makeInstructor,
  makeStudent,
} from '../helpers/fakes';

const NOW = new Date('2026-11-27T12:00:00Z');
const admin: LessonActor = { id: 'u-admin', role: 'admin' };
const instructorActor: LessonActor = { id: 'u-inst', role: 'instructor' };
const studentActor: LessonActor = { id: 'u-stud', role: 'student' };

const categoryB: CategoryAdminRecord = {
  id: '2',
  code: 'B',
  name: 'Categoria B',
  description: null,
  isActive: true,
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

function build(
  options: {
    lessons?: ReturnType<typeof fakeLessonRepository>;
    instructorByUser?: ReturnType<typeof makeInstructor> | null;
    studentByUser?: ReturnType<typeof makeStudent> | null;
    category?: CategoryAdminRecord | null;
    weather?: ReturnType<typeof fakeWeather>;
  } = {},
) {
  const lessons = options.lessons ?? fakeLessonRepository();
  const students = fakeStudentRepository(makeStudent(), options.studentByUser ?? null);
  const instructors = fakeInstructorRepository(makeInstructor(), options.instructorByUser ?? null);
  const scheduler = new SchedulePracticalLessonService(
    {
      students,
      instructors,
      vehicles: fakeVehicleRepository(),
      lessons,
      maintenances: { listOpenByVehicle: async () => [] } as never,
      weather: options.weather ?? fakeWeather(),
    },
    () => NOW,
  );
  const category = options.category === undefined ? categoryB : options.category;
  const service = new PracticalLessonService(
    {
      scheduler,
      lessons,
      students,
      instructors,
      categories: { findById: async () => category } as never,
    },
    () => NOW,
  );
  return { service, lessons };
}

const scheduleInput = {
  studentId: 's1',
  instructorId: 'i1',
  vehicleId: 'v1',
  categoryId: '2',
  startAt: '2026-11-30T10:00:00Z',
  endAt: '2026-11-30T11:00:00Z',
};

describe('PracticalLessonService.schedule', () => {
  it('resolve a categoria no serviço e agenda com o usuário da sessão como responsável', async () => {
    const save = vi.fn(async (draft) => detailFromDraft(draft));
    const { service } = build({ lessons: fakeLessonRepository({ save }) });
    const result = await service.schedule(admin, scheduleInput);
    expect(result.categoryCode).toBe('B');
    expect(result.status).toBe('scheduled');
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('só administrador agenda', async () => {
    const { service } = build();
    await expect(service.schedule(instructorActor, scheduleInput)).rejects.toThrow(ForbiddenError);
    await expect(service.schedule(studentActor, scheduleInput)).rejects.toThrow(ForbiddenError);
  });

  it('recusa aula no passado', async () => {
    const { service } = build();
    await expect(
      service.schedule(admin, {
        ...scheduleInput,
        startAt: '2026-11-26T10:00:00Z',
        endAt: '2026-11-26T11:00:00Z',
      }),
    ).rejects.toThrow(ValidationError);
  });

  it('recusa duração fora de 30 min a 4 h', async () => {
    const { service } = build();
    await expect(
      service.schedule(admin, { ...scheduleInput, endAt: '2026-11-30T10:10:00Z' }),
    ).rejects.toThrow('entre 30 minutos');
    await expect(
      service.schedule(admin, { ...scheduleInput, endAt: '2026-11-30T16:00:00Z' }),
    ).rejects.toThrow('entre 30 minutos');
  });

  it('recusa categoria inexistente ou inativa', async () => {
    await expect(build({ category: null }).service.schedule(admin, scheduleInput)).rejects.toThrow(
      NotFoundError,
    );
    await expect(
      build({ category: { ...categoryB, isActive: false } }).service.schedule(admin, scheduleInput),
    ).rejects.toThrow('Categoria inativa');
  });

  it('recusa entrada malformada vinda do renderer', async () => {
    const { service } = build();
    await expect(service.schedule(admin, null)).rejects.toThrow(ValidationError);
    await expect(service.schedule(admin, { ...scheduleInput, studentId: 42 })).rejects.toThrow(
      ValidationError,
    );
    await expect(service.schedule(admin, { ...scheduleInput, startAt: 'ontem' })).rejects.toThrow(
      ValidationError,
    );
  });
});

describe('PracticalLessonService.reschedule', () => {
  const rescheduleInput = {
    id: 'l1',
    startAt: '2026-12-01T10:00:00Z',
    endAt: '2026-12-01T11:00:00Z',
    reason: 'Aluno pediu',
  };

  it('remarca aula agendada reaproveitando as validações e registrando o motivo', async () => {
    const reschedule = vi.fn(
      async (_id: string, draft: PracticalLessonDraft, _change: LessonStatusChange) =>
        detailFromDraft(draft, 'l-novo'),
    );
    const { service } = build({
      lessons: fakeLessonRepository({ findDetailById: async () => makeDetail(), reschedule }),
    });
    const result = await service.reschedule(admin, rescheduleInput);
    expect(result.id).toBe('l-novo');
    const [originalId, draft, change] = reschedule.mock.calls[0] ?? [];
    expect(originalId).toBe('l1');
    expect(draft?.status).toBe(LessonStatus.Scheduled);
    expect(change).toMatchObject({
      from: LessonStatus.Scheduled,
      to: LessonStatus.Rescheduled,
      reason: 'Aluno pediu',
      changedByUserId: 'u-admin',
    });
  });

  it('só remarca aulas agendadas', async () => {
    const { service } = build({
      lessons: fakeLessonRepository({
        findDetailById: async () => makeDetail({ status: LessonStatus.Completed }),
      }),
    });
    await expect(service.reschedule(admin, rescheduleInput)).rejects.toThrow(
      'Somente aulas agendadas',
    );
  });

  it('aula inexistente vira NOT_FOUND e instrutor não remarca', async () => {
    await expect(build().service.reschedule(admin, rescheduleInput)).rejects.toThrow(NotFoundError);
    await expect(build().service.reschedule(instructorActor, rescheduleInput)).rejects.toThrow(
      ForbiddenError,
    );
  });

  it('o clima bloqueia a remarcação para moto com chuva', async () => {
    const { service } = build({
      lessons: fakeLessonRepository({
        findDetailById: async () => makeDetail({ category: 'A' as never }),
      }),
      weather: fakeWeather(WeatherCondition.Rain),
    });
    // instrutor do fake só ensina B: a regra de categoria (RN-03) também barra
    await expect(service.reschedule(admin, rescheduleInput)).rejects.toThrow(BusinessRuleError);
  });
});

describe('PracticalLessonService.updateStatus', () => {
  const started = makeDetail({
    period: new DateRange(new Date('2026-11-27T09:00:00Z'), new Date('2026-11-27T10:00:00Z')),
  });

  it('admin conclui aula que já começou e grava histórico com responsável', async () => {
    const updateStatus = vi.fn(async (_id: string, change) => makeDetail({ status: change.to }));
    const { service } = build({
      lessons: fakeLessonRepository({ findDetailById: async () => started, updateStatus }),
    });
    const result = await service.updateStatus(admin, { id: 'l1', status: 'completed' });
    expect(result.status).toBe('completed');
    expect(updateStatus.mock.calls[0]?.[1]).toMatchObject({
      from: 'scheduled',
      to: 'completed',
      changedByUserId: 'u-admin',
    });
  });

  it('não conclui aula futura, mas permite cancelar', async () => {
    const updateStatus = vi.fn(async (_id: string, change) => makeDetail({ status: change.to }));
    const { service } = build({
      lessons: fakeLessonRepository({ findDetailById: async () => makeDetail(), updateStatus }),
    });
    await expect(service.updateStatus(admin, { id: 'l1', status: 'completed' })).rejects.toThrow(
      'ainda não começou',
    );
    const cancelled = await service.updateStatus(admin, {
      id: 'l1',
      status: 'cancelled',
      reason: 'Chuva',
    });
    expect(cancelled.status).toBe('cancelled');
  });

  it('bloqueia transições a partir de status terminal', async () => {
    const { service } = build({
      lessons: fakeLessonRepository({
        findDetailById: async () =>
          makeDetail({ status: LessonStatus.Cancelled, period: started.period }),
      }),
    });
    await expect(service.updateStatus(admin, { id: 'l1', status: 'completed' })).rejects.toThrow(
      'Não é possível mudar',
    );
  });

  it('rejeita status de destino inválido', async () => {
    const { service } = build({
      lessons: fakeLessonRepository({ findDetailById: async () => started }),
    });
    await expect(service.updateStatus(admin, { id: 'l1', status: 'rescheduled' })).rejects.toThrow(
      ValidationError,
    );
    await expect(service.updateStatus(admin, { id: 'l1', status: 'qualquer' })).rejects.toThrow(
      ValidationError,
    );
  });

  it('instrutor só mexe nas próprias aulas e não cancela', async () => {
    const own = build({
      instructorByUser: makeInstructor({ id: 'i1' }),
      lessons: fakeLessonRepository({
        findDetailById: async () => started,
        updateStatus: async (_i, c) => makeDetail({ status: c.to }),
      }),
    });
    expect(
      (await own.service.updateStatus(instructorActor, { id: 'l1', status: 'in_progress' })).status,
    ).toBe('in_progress');
    await expect(
      own.service.updateStatus(instructorActor, { id: 'l1', status: 'cancelled' }),
    ).rejects.toThrow(ForbiddenError);

    const other = build({
      instructorByUser: makeInstructor({ id: 'i-outro' }),
      lessons: fakeLessonRepository({ findDetailById: async () => started }),
    });
    await expect(
      other.service.updateStatus(instructorActor, { id: 'l1', status: 'completed' }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('aluno nunca altera status', async () => {
    const { service } = build({
      lessons: fakeLessonRepository({ findDetailById: async () => started }),
    });
    await expect(
      service.updateStatus(studentActor, { id: 'l1', status: 'completed' }),
    ).rejects.toThrow(ForbiddenError);
  });
});

describe('PracticalLessonService - leitura com escopo por perfil', () => {
  it('admin vê tudo e o instrutor é forçado ao próprio id, ignorando o filtro do renderer', async () => {
    const listDetails = vi.fn(async (q) => ({
      items: [],
      page: q.page,
      pageSize: q.pageSize,
      total: 0,
      totalPages: 1,
    }));
    const { service } = build({
      instructorByUser: makeInstructor({ id: 'i7' }),
      lessons: fakeLessonRepository({ listDetails }),
    });
    await service.list(admin, { instructorId: '99' });
    expect(listDetails.mock.calls[0]?.[0]).toMatchObject({ instructorId: '99' });

    await service.list(instructorActor, { instructorId: '99' });
    expect(listDetails.mock.calls[1]?.[0]).toMatchObject({ instructorId: 'i7' });
  });

  it('aluno só enxerga as próprias aulas', async () => {
    const listDetails = vi.fn(async (q) => ({
      items: [],
      page: q.page,
      pageSize: q.pageSize,
      total: 0,
      totalPages: 1,
    }));
    const { service } = build({
      studentByUser: makeStudent({ id: 's5' }),
      lessons: fakeLessonRepository({ listDetails }),
    });
    await service.list(studentActor, { studentId: 's1' });
    expect(listDetails.mock.calls[0]?.[0]).toMatchObject({ studentId: 's5' });
  });

  it('perfil sem cadastro vinculado recebe lista vazia sem consultar o banco', async () => {
    const listDetails = vi.fn();
    const { service } = build({ lessons: fakeLessonRepository({ listDetails }) });
    const page = await service.list(studentActor, {});
    expect(page.items).toHaveLength(0);
    expect(listDetails).not.toHaveBeenCalled();
  });

  it('getById respeita o dono da aula', async () => {
    const lessons = fakeLessonRepository({ findDetailById: async () => makeDetail() });
    expect((await build({ lessons }).service.getById(admin, 'l1')).id).toBe('l1');
    await expect(
      build({ lessons, studentByUser: makeStudent({ id: 'outro' }) }).service.getById(
        studentActor,
        'l1',
      ),
    ).rejects.toThrow(ForbiddenError);
    expect(
      (
        await build({ lessons, studentByUser: makeStudent({ id: 's1' }) }).service.getById(
          studentActor,
          'l1',
        )
      ).id,
    ).toBe('l1');
    await expect(build().service.getById(admin, 'zzz')).rejects.toThrow(NotFoundError);
  });
});
