import type { NotificationDto, Paged } from '../../../../shared/dto';
import type { RoleCode } from '../../../domain/auth';
import { ForbiddenError, NotFoundError } from '../../../domain/errors';
import type {
  NotificationRecord,
  NotificationRepository,
  PerformanceLevel,
  PracticalLessonDetailRecord,
  PracticalLessonRecord,
  PracticalLessonRepository,
  StudentRepository,
} from '../../../domain/repositories';
import { requireId } from '../../validators/adminValidators';
import { parseNotificationListQuery } from '../../validators/engagementValidators';
import type { SettingsReader } from '../settings/SettingsService';

export interface NotificationActor {
  readonly id: string;
  readonly role: RoleCode;
}

export function formatLessonMoment(date: Date): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

/** Mensagem personalizada por desempenho (RN-11): o tom muda conforme o nível da última avaliação. */
export function performanceMessage(
  level: PerformanceLevel,
  score: number,
): { subject: string; message: string } {
  const nota = score.toFixed(1).replace('.', ',');
  switch (level) {
    case 'excellent':
      return {
        subject: 'Excelente desempenho!',
        message: `Parabéns! Sua última aula prática teve nota ${nota}. Continue assim — você está muito perto da prova.`,
      };
    case 'good':
      return {
        subject: 'Bom desempenho',
        message: `Boa aula! Sua nota foi ${nota}. Você está evoluindo bem; siga praticando os pontos indicados pelo instrutor.`,
      };
    case 'regular':
      return {
        subject: 'Continue praticando',
        message: `Sua nota na última aula foi ${nota}. Revise as orientações do instrutor e reforce o treino na próxima aula.`,
      };
    default:
      return {
        subject: 'Atenção ao seu desempenho',
        message: `Sua nota na última aula foi ${nota}. Recomendamos conversar com o instrutor e agendar mais aulas para reforço.`,
      };
  }
}

export const toNotificationDto = (n: NotificationRecord): NotificationDto => ({
  id: n.id,
  studentId: n.studentId,
  practicalLessonId: n.practicalLessonId,
  type: n.type,
  status: n.status,
  subject: n.subject,
  message: n.message,
  scheduledFor: n.scheduledFor ? n.scheduledFor.toISOString() : null,
  sentAt: n.sentAt ? n.sentAt.toISOString() : null,
  readAt: n.readAt ? n.readAt.toISOString() : null,
  createdAt: n.createdAt.toISOString(),
});

/**
 * Notificações internas (canal `in_app`): lembrete 1 dia antes da aula (RN-11), aviso de
 * remarcação e mensagem por desempenho. Tudo fica registrado na tabela `notifications` (log).
 */
export class NotificationService {
  constructor(
    private readonly deps: {
      notifications: NotificationRepository;
      lessons: PracticalLessonRepository;
      students: StudentRepository;
      /** Opcional: antecedência do lembrete (`scheduling.reminderHoursBefore`, padrão 24 h). */
      settings?: SettingsReader;
    },
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * Um ciclo do agendador: cria o lembrete das aulas que começam nas próximas 24 h (uma vez por aula,
   * mesmo se o app ficou fechado) e entrega as notificações vencidas.
   */
  async runCycle(): Promise<{ created: number; delivered: number }> {
    const now = this.now();
    const leadMs =
      ((await this.deps.settings?.getInteger('scheduling.reminderHoursBefore', 24)) ?? 24) *
      60 *
      60 *
      1000;
    const upcoming = await this.deps.lessons.listScheduledBetween(
      now,
      new Date(now.getTime() + leadMs),
    );
    let created = 0;
    for (const lesson of upcoming) {
      if (await this.deps.notifications.existsForLesson(lesson.id, 'reminder')) continue;
      const detail = await this.deps.lessons.findDetailById(lesson.id);
      const where = detail ? ` com ${detail.instructorName} (veículo ${detail.vehiclePlate})` : '';
      await this.deps.notifications.create({
        studentId: lesson.studentId,
        practicalLessonId: lesson.id,
        type: 'reminder',
        subject: 'Lembrete de aula prática',
        message: `Lembrete: você tem aula prática em ${formatLessonMoment(lesson.period.startAt)}${where}.`,
        scheduledFor: new Date(lesson.period.startAt.getTime() - leadMs),
      });
      created += 1;
    }
    const delivered = await this.deps.notifications.deliverDue(now);
    return { created, delivered };
  }

  async notifyRescheduled(
    original: PracticalLessonDetailRecord,
    created: PracticalLessonDetailRecord,
  ): Promise<void> {
    await this.deps.notifications.create({
      studentId: original.studentId,
      practicalLessonId: created.id,
      type: 'reschedule',
      subject: 'Aula remarcada',
      message: `Sua aula de ${formatLessonMoment(original.period.startAt)} foi remarcada para ${formatLessonMoment(created.period.startAt)}.`,
    });
    await this.deps.notifications.deliverDue(this.now());
  }

  /** Aulas remarcadas em lote (risco de alagamento): o aluno precisa escolher nova data. */
  async notifyBatchRescheduled(
    lessons: readonly PracticalLessonRecord[],
    reason: string,
  ): Promise<void> {
    for (const lesson of lessons) {
      await this.deps.notifications.create({
        studentId: lesson.studentId,
        practicalLessonId: lesson.id,
        type: 'reschedule',
        subject: 'Aula precisa ser remarcada',
        message: `Sua aula de ${formatLessonMoment(lesson.period.startAt)} foi cancelada para remarcação. Motivo: ${reason} Procure a autoescola para escolher uma nova data.`,
      });
    }
    await this.deps.notifications.deliverDue(this.now());
  }

  async notifyPerformance(
    studentId: string,
    lessonId: string,
    level: PerformanceLevel,
    score: number,
  ): Promise<void> {
    const { subject, message } = performanceMessage(level, score);
    await this.deps.notifications.create({
      studentId,
      practicalLessonId: lessonId,
      type: 'performance',
      subject,
      message,
    });
    await this.deps.notifications.deliverDue(this.now());
  }

  async list(actor: NotificationActor, input: unknown): Promise<Paged<NotificationDto>> {
    const query = parseNotificationListQuery(input);
    if (actor.role === 'admin') {
      const page = await this.deps.notifications.list(query);
      return { ...page, items: page.items.map(toNotificationDto) };
    }
    const student =
      actor.role === 'student' ? await this.deps.students.findByUserId(actor.id) : null;
    if (!student)
      return { items: [], page: query.page, pageSize: query.pageSize, total: 0, totalPages: 1 };
    const page = await this.deps.notifications.list({
      ...query,
      studentId: student.id,
      deliveredOnly: true,
    });
    return { ...page, items: page.items.map(toNotificationDto) };
  }

  async markRead(actor: NotificationActor, idValue: unknown): Promise<void> {
    const id = requireId(idValue, 'id');
    if (actor.role === 'instructor')
      throw new ForbiddenError('Você não tem permissão para esta ação.');
    let studentId: string | undefined;
    if (actor.role === 'student') {
      const student = await this.deps.students.findByUserId(actor.id);
      if (!student) throw new NotFoundError('Notificação não encontrada.', { id });
      studentId = student.id;
    }
    const found = await this.deps.notifications.markRead(id, this.now(), studentId);
    if (!found) throw new NotFoundError('Notificação não encontrada.', { id });
  }

  async unreadCount(actor: NotificationActor): Promise<number> {
    if (actor.role !== 'student') return 0;
    const student = await this.deps.students.findByUserId(actor.id);
    return student ? this.deps.notifications.countUnread(student.id) : 0;
  }
}
