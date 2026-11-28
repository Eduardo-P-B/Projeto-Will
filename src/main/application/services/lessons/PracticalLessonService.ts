import type { Paged, PracticalLessonDto } from '../../../../shared/dto';
import type { RoleCode } from '../../../domain/auth';
import { LessonStatus } from '../../../domain/enums';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../domain/errors';
import type {
  CategoryAdminRepository,
  InstructorRepository,
  PracticalLessonDetailRecord,
  PracticalLessonDraft,
  PracticalLessonRepository,
  StudentRepository,
} from '../../../domain/repositories';
import { toCategoryCode } from './categoryCode';
import {
  parseLessonListQuery,
  parseRescheduleLessonInput,
  parseScheduleLessonInput,
  parseUpdateLessonStatusInput,
} from '../../validators/lessonValidators';
import { requireId } from '../../validators/adminValidators';
import type { SchedulePracticalLessonService } from '../index';
import { toPracticalLessonDto } from './lessonDtoMapper';

/** Usuário autenticado que executa o caso de uso (vem da sessão no main, nunca do renderer). */
export interface LessonActor {
  readonly id: string;
  readonly role: RoleCode;
}

/** Transições permitidas (aulas `completed`, `cancelled` e `rescheduled` são terminais). */
const ALLOWED_TRANSITIONS: Readonly<Record<LessonStatus, readonly LessonStatus[]>> = {
  [LessonStatus.Scheduled]: [
    LessonStatus.InProgress,
    LessonStatus.Completed,
    LessonStatus.Cancelled,
  ],
  [LessonStatus.InProgress]: [LessonStatus.Completed, LessonStatus.Cancelled],
  [LessonStatus.Completed]: [],
  [LessonStatus.Cancelled]: [],
  [LessonStatus.Rescheduled]: [],
};

/** Instrutor registra início/conclusão das próprias aulas; cancelar é decisão do administrativo. */
const INSTRUCTOR_TARGETS: readonly LessonStatus[] = [
  LessonStatus.InProgress,
  LessonStatus.Completed,
];

const STATUS_LABEL: Readonly<Record<LessonStatus, string>> = {
  [LessonStatus.Scheduled]: 'agendada',
  [LessonStatus.InProgress]: 'em andamento',
  [LessonStatus.Completed]: 'realizada',
  [LessonStatus.Cancelled]: 'cancelada',
  [LessonStatus.Rescheduled]: 'remarcada',
};

export interface PracticalLessonServiceDeps {
  scheduler: SchedulePracticalLessonService;
  lessons: PracticalLessonRepository;
  students: StudentRepository;
  instructors: InstructorRepository;
  categories: CategoryAdminRepository;
  /** Opcional: avisa o aluno quando a aula é remarcada. Falha aqui nunca desfaz a remarcação. */
  notifier?: {
    notifyRescheduled(
      original: PracticalLessonDetailRecord,
      created: PracticalLessonDetailRecord,
    ): Promise<void>;
  };
}

/**
 * Casos de uso de aula prática (Sprint 06): listar, consultar, agendar, remarcar e mudar status.
 * Regras RN-01..RN-10 ficam no `SchedulePracticalLessonService`; aqui entram validação de
 * entrada, escopo por perfil (RBAC de leitura), transições e histórico.
 */
export class PracticalLessonService {
  constructor(
    private readonly deps: PracticalLessonServiceDeps,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(actor: LessonActor, input: unknown): Promise<Paged<PracticalLessonDto>> {
    const query = parseLessonListQuery(input);
    const scope = await this.resolveScope(actor);
    if (scope === 'none') {
      return { items: [], page: query.page, pageSize: query.pageSize, total: 0, totalPages: 1 };
    }
    // O escopo do perfil sobrescreve qualquer filtro vindo do renderer.
    const scoped = { ...query, ...scope };
    const result = await this.deps.lessons.listDetails(scoped);
    return { ...result, items: result.items.map(toPracticalLessonDto) };
  }

  async getById(actor: LessonActor, idValue: unknown): Promise<PracticalLessonDto> {
    const id = requireId(idValue, 'id');
    const lesson = await this.deps.lessons.findDetailById(id);
    if (!lesson) throw new NotFoundError('Aula não encontrada.', { id });
    await this.assertCanView(actor, lesson.studentId, lesson.instructorId);
    return toPracticalLessonDto(lesson);
  }

  async schedule(actor: LessonActor, input: unknown): Promise<PracticalLessonDto> {
    this.assertAdmin(actor);
    const parsed = parseScheduleLessonInput(input);
    this.assertNotInPast(parsed.startAt);
    const category = await this.resolveCategory(parsed.categoryId);

    return this.deps.scheduler.execute({
      studentId: parsed.studentId,
      instructorId: parsed.instructorId,
      vehicleId: parsed.vehicleId,
      category,
      startAt: parsed.startAt,
      endAt: parsed.endAt,
      ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
      actorUserId: actor.id,
      confirmWeatherUnavailable: parsed.confirmWeatherUnavailable,
    });
  }

  async reschedule(actor: LessonActor, input: unknown): Promise<PracticalLessonDto> {
    this.assertAdmin(actor);
    const parsed = parseRescheduleLessonInput(input);
    this.assertNotInPast(parsed.startAt);

    const original = await this.deps.lessons.findDetailById(parsed.id);
    if (!original) throw new NotFoundError('Aula não encontrada.', { id: parsed.id });
    if (original.status !== LessonStatus.Scheduled) {
      throw new BusinessRuleError('Somente aulas agendadas podem ser remarcadas.', {
        code: 'LESSON_NOT_RESCHEDULABLE',
        status: original.status,
      });
    }

    // Mesmas validações do agendamento (RN-01..RN-08), ignorando a própria aula no conflito.
    const validated = await this.deps.scheduler.validate({
      studentId: original.studentId,
      instructorId: original.instructorId,
      vehicleId: original.vehicleId,
      category: original.category,
      startAt: parsed.startAt,
      endAt: parsed.endAt,
      ignoreLessonId: original.id,
      actorUserId: actor.id,
      confirmWeatherUnavailable: parsed.confirmWeatherUnavailable,
    });

    const draft: PracticalLessonDraft = {
      studentId: original.studentId,
      instructorId: original.instructorId,
      vehicleId: original.vehicleId,
      category: original.category,
      period: validated.period,
      status: LessonStatus.Scheduled,
      ...(original.notes !== undefined ? { notes: original.notes } : {}),
      weather: {
        condition: validated.forecast.condition,
        rainProbabilityPercent: validated.forecast.rainProbabilityPercent,
        floodRisk: validated.forecast.floodRisk,
      },
    };
    const created = await this.deps.lessons.reschedule(original.id, draft, {
      from: LessonStatus.Scheduled,
      to: LessonStatus.Rescheduled,
      reason: parsed.reason ?? 'Aula remarcada pela administração.',
      changedByUserId: actor.id,
      changedAt: this.now(),
    });
    if (!created) throw new NotFoundError('Aula não encontrada.', { id: parsed.id });
    try {
      await this.deps.notifier?.notifyRescheduled(original, created);
    } catch {
      // A remarcação já foi gravada; o aviso ao aluno é best-effort.
    }
    return { ...toPracticalLessonDto(created), weatherWarning: validated.weatherWarning };
  }

  async updateStatus(actor: LessonActor, input: unknown): Promise<PracticalLessonDto> {
    if (actor.role === 'student') {
      throw new ForbiddenError('Você não tem permissão para alterar o status da aula.');
    }
    const parsed = parseUpdateLessonStatusInput(input);
    const lesson = await this.deps.lessons.findDetailById(parsed.id);
    if (!lesson) throw new NotFoundError('Aula não encontrada.', { id: parsed.id });

    if (actor.role === 'instructor') {
      const instructor = await this.deps.instructors.findByUserId(actor.id);
      if (!instructor || instructor.id !== lesson.instructorId) {
        throw new ForbiddenError('Você só pode alterar o status das suas próprias aulas.');
      }
      if (!INSTRUCTOR_TARGETS.includes(parsed.status)) {
        throw new ForbiddenError('Instrutores podem apenas iniciar ou concluir aulas.');
      }
    }

    if (!ALLOWED_TRANSITIONS[lesson.status].includes(parsed.status)) {
      throw new BusinessRuleError(
        `Não é possível mudar uma aula ${STATUS_LABEL[lesson.status]} para ${STATUS_LABEL[parsed.status]}.`,
        { code: 'LESSON_INVALID_TRANSITION', from: lesson.status, to: parsed.status },
      );
    }
    const startsInFuture = lesson.period.startAt.getTime() > this.now().getTime();
    if (startsInFuture && parsed.status !== LessonStatus.Cancelled) {
      throw new BusinessRuleError(
        'Não é possível iniciar ou concluir uma aula que ainda não começou.',
        {
          code: 'LESSON_NOT_STARTED',
        },
      );
    }

    const updated = await this.deps.lessons.updateStatus(lesson.id, {
      from: lesson.status,
      to: parsed.status,
      ...(parsed.reason !== undefined ? { reason: parsed.reason } : {}),
      changedByUserId: actor.id,
      changedAt: this.now(),
    });
    if (!updated) throw new NotFoundError('Aula não encontrada.', { id: parsed.id });
    return toPracticalLessonDto(updated);
  }

  // ---------------------------------------------------------------------------------------------

  private async resolveCategory(categoryId: string) {
    const category = await this.deps.categories.findById(categoryId);
    if (!category) throw new NotFoundError('Categoria não encontrada.', { categoryId });
    if (!category.isActive)
      throw new BusinessRuleError('Categoria inativa.', { code: 'CATEGORY_INACTIVE' });
    return toCategoryCode(category.code);
  }

  /** Filtro obrigatório por perfil: instrutor vê as suas aulas, aluno vê as dele. */
  private async resolveScope(
    actor: LessonActor,
  ): Promise<{ instructorId: string } | { studentId: string } | Record<string, never> | 'none'> {
    if (actor.role === 'admin') return {};
    if (actor.role === 'instructor') {
      const instructor = await this.deps.instructors.findByUserId(actor.id);
      return instructor ? { instructorId: instructor.id } : 'none';
    }
    const student = await this.deps.students.findByUserId(actor.id);
    return student ? { studentId: student.id } : 'none';
  }

  private async assertCanView(
    actor: LessonActor,
    studentId: string,
    instructorId: string,
  ): Promise<void> {
    if (actor.role === 'admin') return;
    if (actor.role === 'instructor') {
      const instructor = await this.deps.instructors.findByUserId(actor.id);
      if (instructor?.id === instructorId) return;
    } else {
      const student = await this.deps.students.findByUserId(actor.id);
      if (student?.id === studentId) return;
    }
    throw new ForbiddenError('Você não tem permissão para ver esta aula.');
  }

  private assertAdmin(actor: LessonActor): void {
    if (actor.role !== 'admin')
      throw new ForbiddenError('Você não tem permissão para realizar esta ação.');
  }

  private assertNotInPast(startAt: Date): void {
    if (startAt.getTime() < this.now().getTime()) {
      throw new ValidationError('Não é possível agendar uma aula no passado.', {
        field: 'startAt',
      });
    }
  }
}
