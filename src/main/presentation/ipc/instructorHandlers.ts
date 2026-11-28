import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  InstructorCreateInputDto,
  InstructorDto,
  InstructorListQueryDto,
  InstructorUpdateInputDto,
  Paged,
} from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { InstructorAdminService } from '../../application/services/instructors/InstructorAdminService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

export class InstructorIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly instructors: InstructorAdminService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.instructorsList,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: InstructorListQueryDto | undefined) => {
        try { return ok<Paged<InstructorDto>>(await this.instructors.list(input)); }
        catch (error) { return toApiError<Paged<InstructorDto>>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.instructorsGet,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try { return ok<InstructorDto>(await this.instructors.getById(input?.id)); }
        catch (error) { return toApiError<InstructorDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.instructorsCreate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: InstructorCreateInputDto) => {
        try { return ok<InstructorDto>(await this.instructors.create(input)); }
        catch (error) { return toApiError<InstructorDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.instructorsUpdate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: InstructorUpdateInputDto) => {
        try { return ok<InstructorDto>(await this.instructors.update(input)); }
        catch (error) { return toApiError<InstructorDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.instructorsDelete,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try {
          await this.instructors.delete(input?.id);
          return ok<void>(undefined as void);
        } catch (error) { return toApiError<void>(error); }
      }),
    );
  }
}
