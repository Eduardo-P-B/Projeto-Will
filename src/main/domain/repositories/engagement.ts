import type { PagedQuery, PagedResult } from './admin';

export type NotificationType = 'reminder' | 'performance' | 'reschedule' | 'general';
export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'cancelled';
export type PerformanceLevel = 'excellent' | 'good' | 'regular' | 'needs_attention';

export interface NotificationRecord {
  readonly id: string;
  readonly studentId: string | null;
  readonly practicalLessonId: string | null;
  readonly type: NotificationType;
  readonly status: NotificationStatus;
  readonly subject: string | null;
  readonly message: string;
  readonly scheduledFor: Date | null;
  readonly sentAt: Date | null;
  readonly readAt: Date | null;
  readonly createdAt: Date;
}

export interface CreateNotificationRecord {
  readonly studentId: string;
  readonly practicalLessonId?: string;
  readonly type: NotificationType;
  readonly subject: string;
  readonly message: string;
  /** Quando deve ser entregue; ausente = imediatamente. */
  readonly scheduledFor?: Date;
}

export interface NotificationListQuery extends PagedQuery {
  readonly studentId?: string;
  /** Alunos só enxergam o que já foi entregue (`sent`). */
  readonly deliveredOnly?: boolean;
  readonly unreadOnly?: boolean;
}

/** Log de notificações (RN-11): toda mensagem gerada fica registrada na tabela `notifications`. */
export interface NotificationRepository {
  create(input: CreateNotificationRecord): Promise<NotificationRecord>;
  existsForLesson(practicalLessonId: string, type: NotificationType): Promise<boolean>;
  /** Marca como `sent` as pendentes com data de entrega vencida. Devolve quantas foram entregues. */
  deliverDue(now: Date): Promise<number>;
  list(query: NotificationListQuery): Promise<PagedResult<NotificationRecord>>;
  /** Marca como lida. Com `studentId`, só se a notificação for desse aluno. */
  markRead(id: string, readAt: Date, studentId?: string): Promise<boolean>;
  countUnread(studentId: string): Promise<number>;
}

export interface EvaluationAdminRecord {
  readonly id: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly practicalLessonId: string | null;
  readonly instructorId: string | null;
  readonly instructorName: string | null;
  readonly score: number | null;
  readonly performanceLevel: PerformanceLevel | null;
  readonly strengths: string | null;
  readonly weaknesses: string | null;
  readonly notes: string | null;
  readonly evaluatedAt: Date;
}

export interface CreateEvaluationRecord {
  readonly studentId: string;
  readonly practicalLessonId: string;
  readonly instructorId: string;
  readonly score: number;
  readonly performanceLevel: PerformanceLevel;
  readonly strengths: string | null;
  readonly weaknesses: string | null;
  readonly notes: string | null;
  readonly evaluatedAt: Date;
}

export interface EvaluationListQuery extends PagedQuery {
  readonly studentId?: string;
  readonly instructorId?: string;
}

export interface EvaluationAdminRepository {
  create(input: CreateEvaluationRecord): Promise<EvaluationAdminRecord>;
  existsForLesson(practicalLessonId: string): Promise<boolean>;
  list(query: EvaluationListQuery): Promise<PagedResult<EvaluationAdminRecord>>;
}
