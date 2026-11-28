import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  LearningLicenseCreateInputDto,
  LearningLicenseDto,
  LearningLicenseListQueryDto,
  LearningLicenseUpdateInputDto,
  Paged,
  TheoryAttendanceInputDto,
  TheoryClassCreateInputDto,
  TheoryClassDto,
  TheoryClassListQueryDto,
  TheoryClassUpdateInputDto,
  TheoryEnrollInputDto,
  TheoryEnrollmentDto,
  TheoryExamCreateInputDto,
  TheoryExamDto,
  TheoryExamListQueryDto,
  TheoryExamUpdateInputDto,
} from '../../../shared/dto';
import type { ApiResult } from '../../../shared/result';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { TheoryAdminService } from '../../application/services/theory/TheoryAdminService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

/** Handlers IPC do módulo teórico (somente admin). Sem regra de negócio: tudo no `TheoryAdminService`. */
export class TheoryIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly theory: TheoryAdminService,
  ) {}

  register(): void {
    this.admin<TheoryClassListQueryDto | undefined, Paged<TheoryClassDto>>(
      IpcChannels.theoryClassesList,
      (i) => this.theory.listClasses(i),
    );
    this.admin<{ id: string }, TheoryClassDto>(IpcChannels.theoryClassesGet, (i) =>
      this.theory.getClass(i?.id),
    );
    this.admin<TheoryClassCreateInputDto, TheoryClassDto>(IpcChannels.theoryClassesCreate, (i) =>
      this.theory.createClass(i),
    );
    this.admin<TheoryClassUpdateInputDto, TheoryClassDto>(IpcChannels.theoryClassesUpdate, (i) =>
      this.theory.updateClass(i),
    );
    this.admin<{ id: string }, TheoryClassDto>(IpcChannels.theoryClassesCancel, (i) =>
      this.theory.cancelClass(i?.id),
    );

    this.admin<{ theoryClassId: string }, readonly TheoryEnrollmentDto[]>(
      IpcChannels.theoryEnrollmentsList,
      (i) => this.theory.listEnrollments(i?.theoryClassId),
    );
    this.admin<TheoryEnrollInputDto, TheoryEnrollmentDto>(
      IpcChannels.theoryEnrollmentsEnroll,
      (i) => this.theory.enroll(i),
    );
    this.admin<TheoryEnrollInputDto, void>(IpcChannels.theoryEnrollmentsUnenroll, (i) =>
      this.theory.unenroll(i),
    );
    this.admin<TheoryAttendanceInputDto, TheoryEnrollmentDto>(
      IpcChannels.theoryEnrollmentsAttendance,
      (i) => this.theory.setAttendance(i),
    );

    this.admin<TheoryExamListQueryDto | undefined, Paged<TheoryExamDto>>(
      IpcChannels.theoryExamsList,
      (i) => this.theory.listExams(i),
    );
    this.admin<TheoryExamCreateInputDto, TheoryExamDto>(IpcChannels.theoryExamsCreate, (i) =>
      this.theory.createExam(i),
    );
    this.admin<TheoryExamUpdateInputDto, TheoryExamDto>(IpcChannels.theoryExamsUpdate, (i) =>
      this.theory.updateExam(i),
    );
    this.admin<{ id: string }, void>(IpcChannels.theoryExamsDelete, (i) =>
      this.theory.deleteExam(i?.id),
    );

    this.admin<LearningLicenseListQueryDto | undefined, Paged<LearningLicenseDto>>(
      IpcChannels.learningLicensesList,
      (i) => this.theory.listLicenses(i),
    );
    this.admin<LearningLicenseCreateInputDto, LearningLicenseDto>(
      IpcChannels.learningLicensesCreate,
      (i) => this.theory.createLicense(i),
    );
    this.admin<LearningLicenseUpdateInputDto, LearningLicenseDto>(
      IpcChannels.learningLicensesUpdate,
      (i) => this.theory.updateLicense(i),
    );
    this.admin<{ id: string }, LearningLicenseDto>(IpcChannels.learningLicensesCancel, (i) =>
      this.theory.cancelLicense(i?.id),
    );
  }

  private admin<TInput, TOutput>(channel: string, run: (input: TInput) => Promise<TOutput>): void {
    this.ipc.handle(
      channel,
      withIpcGuard(
        this.auth,
        { roles: ['admin'] },
        async (input: TInput): Promise<ApiResult<TOutput>> => {
          try {
            return ok<TOutput>(await run(input));
          } catch (error) {
            return toApiError<TOutput>(error);
          }
        },
      ),
    );
  }
}
