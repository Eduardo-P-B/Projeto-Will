import type { RoleCode, Session } from '../../domain/auth';
import type { ApiResult } from '../../../shared/result';
import { fail } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';

export type IpcHandler<TInput, TOutput> = (
  event: Electron.IpcMainInvokeEvent,
  input: TInput,
) => Promise<ApiResult<TOutput>> | ApiResult<TOutput>;

export interface IpcGuardOptions {
  readonly roles?: readonly RoleCode[];
}

export function withIpcGuard<TInput, TOutput>(
  auth: AuthService,
  options: IpcGuardOptions,
  handler: (input: TInput, session: Session) => Promise<ApiResult<TOutput>>,
): IpcHandler<TInput, TOutput> {
  return async (_event: Electron.IpcMainInvokeEvent, input: TInput): Promise<ApiResult<TOutput>> => {
    try {
      const session = auth.requireSession();
      if (options.roles && !options.roles.includes(session.user.role)) {
        return fail('FORBIDDEN', 'Você não tem permissão para realizar esta ação.');
      }
      return await handler(input, session);
    } catch (error) {
      if (error instanceof Error && error.name === 'UnauthenticatedError') {
        return fail('UNAUTHENTICATED', error.message);
      }
      throw error;
    }
  };
}
