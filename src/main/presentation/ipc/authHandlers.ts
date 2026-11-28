import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import { ok } from '../../../shared/result';
import type { LoginInputDto, SessionDto } from '../../../shared/dto';
import type { AuthService } from '../../application/services/auth/AuthService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

export class AuthIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
  ) {}

  register(): void {
    this.ipc.handle(IpcChannels.authLogin, async (_event, input: LoginInputDto) => {
      try {
        const session = await this.auth.login(input as LoginInputDto);
        return ok(session);
      } catch (error) {
        return toApiError<SessionDto>(error);
      }
    });

    this.ipc.handle(
      IpcChannels.authLogout,
      withIpcGuard(this.auth, {}, async () => {
        try {
          await this.auth.logout();
          return ok(undefined as void);
        } catch (error) {
          return toApiError<void>(error);
        }
      }),
    );

    this.ipc.handle(IpcChannels.authSession, async () => {
      try {
        const session = await this.auth.session();
        return ok(session);
      } catch (error) {
        return toApiError<SessionDto | null>(error);
      }
    });

    // Canal de diagnóstico protegido para demonstrar RBAC no main.
    this.ipc.handle(
      IpcChannels.authAdminPing,
      withIpcGuard(this.auth, { roles: ['admin'] }, async () => ok({ pong: true as const })),
    );
  }
}
