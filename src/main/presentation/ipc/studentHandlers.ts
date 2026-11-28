import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  Paged,
  StudentCreateInputDto,
  StudentDto,
  StudentListQueryDto,
  StudentUpdateInputDto,
} from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { StudentAdminService } from '../../application/services/students/StudentAdminService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

export class StudentIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly students: StudentAdminService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.studentsList,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: StudentListQueryDto | undefined) => {
        try { return ok<Paged<StudentDto>>(await this.students.list(input)); }
        catch (error) { return toApiError<Paged<StudentDto>>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.studentsGet,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try { return ok<StudentDto>(await this.students.getById(input?.id)); }
        catch (error) { return toApiError<StudentDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.studentsCreate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: StudentCreateInputDto) => {
        try { return ok<StudentDto>(await this.students.create(input)); }
        catch (error) { return toApiError<StudentDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.studentsUpdate,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: StudentUpdateInputDto) => {
        try { return ok<StudentDto>(await this.students.update(input)); }
        catch (error) { return toApiError<StudentDto>(error); }
      }),
    );

    this.ipc.handle(
      IpcChannels.studentsDelete,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { id: string }) => {
        try {
          await this.students.delete(input?.id);
          return ok<void>(undefined as void);
        } catch (error) { return toApiError<void>(error); }
      }),
    );
  }
}
