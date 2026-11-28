import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  EvaluationCreateInputDto,
  EvaluationDto,
  EvaluationListQueryDto,
  NotificationDto,
  NotificationListQueryDto,
  Paged,
  StudentReportViewDto,
} from '../../../shared/dto';
import type { ApiResult } from '../../../shared/result';
import { ok } from '../../../shared/result';
import type { Session } from '../../domain/auth';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { EvaluationService } from '../../application/services/engagement/EvaluationService';
import type { NotificationService } from '../../application/services/engagement/NotificationService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

type Role = 'admin' | 'instructor' | 'student';

/** Notificações, avaliações e relatório individual. RBAC por canal aqui; escopo por registro nos serviços. */
export class EngagementIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly notifications: NotificationService,
    private readonly evaluations: EvaluationService,
  ) {}

  register(): void {
    this.handle<NotificationListQueryDto | undefined, Paged<NotificationDto>>(
      IpcChannels.notificationsList,
      ['admin', 'student'],
      (i, s) => this.notifications.list(s.user, i),
    );
    this.handle<{ id: string }, void>(
      IpcChannels.notificationsMarkRead,
      ['admin', 'student'],
      (i, s) => this.notifications.markRead(s.user, i?.id),
    );
    this.handle<undefined, number>(
      IpcChannels.notificationsUnreadCount,
      ['admin', 'student'],
      (_i, s) => this.notifications.unreadCount(s.user),
    );
    this.handle<EvaluationListQueryDto | undefined, Paged<EvaluationDto>>(
      IpcChannels.evaluationsList,
      ['admin', 'instructor', 'student'],
      (i, s) => this.evaluations.list(s.user, i),
    );
    this.handle<EvaluationCreateInputDto, EvaluationDto>(
      IpcChannels.evaluationsCreate,
      ['admin', 'instructor'],
      (i, s) => this.evaluations.create(s.user, i),
    );
    this.handle<{ studentId?: string }, StudentReportViewDto>(
      IpcChannels.reportsStudent,
      ['admin', 'student'],
      (i, s) => this.evaluations.studentReport(s.user, i?.studentId),
    );
  }

  private handle<TInput, TOutput>(
    channel: string,
    roles: Role[],
    run: (input: TInput, session: Session) => Promise<TOutput>,
  ): void {
    this.ipc.handle(
      channel,
      withIpcGuard(
        this.auth,
        { roles },
        async (input: TInput, session): Promise<ApiResult<TOutput>> => {
          try {
            return ok<TOutput>(await run(input, session));
          } catch (error) {
            return toApiError<TOutput>(error);
          }
        },
      ),
    );
  }
}
