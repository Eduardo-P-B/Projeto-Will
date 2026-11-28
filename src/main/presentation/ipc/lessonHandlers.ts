import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  Paged,
  PracticalLessonDto,
  PracticalLessonListQueryDto,
  PracticalLessonRescheduleInputDto,
  PracticalLessonScheduleInputDto,
  PracticalLessonUpdateStatusInputDto,
} from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { PracticalLessonService } from '../../application/services/lessons/PracticalLessonService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

/**
 * Handlers IPC de aulas práticas. Finos: o RBAC por canal fica aqui; o escopo por registro
 * (instrutor/aluno só veem o que é seu) e as regras RN-01..RN-10 ficam no serviço de aplicação.
 */
export class LessonIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly lessons: PracticalLessonService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.lessonsList,
      withIpcGuard(
        this.auth,
        {},
        async (input: PracticalLessonListQueryDto | undefined, session) => {
          try {
            return ok<Paged<PracticalLessonDto>>(await this.lessons.list(session.user, input));
          } catch (error) {
            return toApiError<Paged<PracticalLessonDto>>(error);
          }
        },
      ),
    );

    this.ipc.handle(
      IpcChannels.lessonsGet,
      withIpcGuard(this.auth, {}, async (input: { id: string }, session) => {
        try {
          return ok<PracticalLessonDto>(await this.lessons.getById(session.user, input?.id));
        } catch (error) {
          return toApiError<PracticalLessonDto>(error);
        }
      }),
    );

    this.ipc.handle(
      IpcChannels.lessonsSchedule,
      withIpcGuard(
        this.auth,
        { roles: ['admin'] },
        async (input: PracticalLessonScheduleInputDto, session) => {
          try {
            return ok<PracticalLessonDto>(await this.lessons.schedule(session.user, input));
          } catch (error) {
            return toApiError<PracticalLessonDto>(error);
          }
        },
      ),
    );

    this.ipc.handle(
      IpcChannels.lessonsReschedule,
      withIpcGuard(
        this.auth,
        { roles: ['admin'] },
        async (input: PracticalLessonRescheduleInputDto, session) => {
          try {
            return ok<PracticalLessonDto>(await this.lessons.reschedule(session.user, input));
          } catch (error) {
            return toApiError<PracticalLessonDto>(error);
          }
        },
      ),
    );

    this.ipc.handle(
      IpcChannels.lessonsUpdateStatus,
      withIpcGuard(
        this.auth,
        { roles: ['admin', 'instructor'] },
        async (input: PracticalLessonUpdateStatusInputDto, session) => {
          try {
            return ok<PracticalLessonDto>(await this.lessons.updateStatus(session.user, input));
          } catch (error) {
            return toApiError<PracticalLessonDto>(error);
          }
        },
      ),
    );
  }
}
