import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  UserCreateInputDto,
  UserDto,
  UserListQueryDto,
  UserUpdateInputDto,
} from '../../../shared/dto';
import type { Paged } from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { UserAdminService } from '../../application/services/users/UserAdminService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

export class UserIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly users: UserAdminService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.usersList,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: UserListQueryDto | undefined) => {
        try { return ok<Paged<UserDto>>(await this.users.list(input)); }
        catch (error) { return toApiError<Paged<UserDto>>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.usersGet,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try { return ok<UserDto>(await this.users.getById(input?.id)); }
        catch (error) { return toApiError<UserDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.usersCreate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: UserCreateInputDto) => {
        try { return ok<UserDto>(await this.users.create(input)); }
        catch (error) { return toApiError<UserDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.usersUpdate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: UserUpdateInputDto) => {
        try {
          const session = this.auth.requireSession();
          return ok<UserDto>(await this.users.update(input, session.user.id));
        } catch (error) { return toApiError<UserDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.usersDelete,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try {
          const session = this.auth.requireSession();
          await this.users.delete(input?.id, session.user.id);
          return ok<void>(undefined as void);
        } catch (error) { return toApiError<void>(error); }
      }),
    );
  }
}
