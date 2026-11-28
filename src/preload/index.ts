import { contextBridge, ipcRenderer } from 'electron';
import { IpcChannels } from '../shared/ipc';
import type {
  HolidayDto,
  SettingDto,
  SettingUpdateInputDto,
  EvaluationCreateInputDto,
  EvaluationDto,
  EvaluationListQueryDto,
  NotificationDto,
  NotificationListQueryDto,
  StudentReportViewDto,
  AddressLookupDto,
  FipeLookupInputDto,
  FipeQuoteDto,
  LearningLicenseCreateInputDto,
  LearningLicenseDto,
  LearningLicenseListQueryDto,
  LearningLicenseUpdateInputDto,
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
  CategoryCreateInputDto,
  CategoryDto,
  CategoryUpdateInputDto,
  InstructorCreateInputDto,
  InstructorDto,
  InstructorListQueryDto,
  InstructorUpdateInputDto,
  LoginInputDto,
  MaintenanceCreateInputDto,
  MaintenanceDto,
  MaintenanceListQueryDto,
  MaintenanceUpdateInputDto,
  Paged,
  PracticalLessonDto,
  PracticalLessonListQueryDto,
  PracticalLessonRescheduleInputDto,
  PracticalLessonScheduleInputDto,
  PracticalLessonUpdateStatusInputDto,
  SessionDto,
  StudentCreateInputDto,
  StudentDto,
  StudentListQueryDto,
  StudentUpdateInputDto,
  UserCreateInputDto,
  UserDto,
  UserListQueryDto,
  UserUpdateInputDto,
  VehicleCreateInputDto,
  VehicleDto,
  VehicleListQueryDto,
  VehicleUpdateInputDto,
} from '../shared/dto';
import type { ApiResult } from '../shared/result';
import type { PreloadApi } from './api';

/**
 * Preload isolado e tipado.
 *
 * Regras (ADR-004):
 * - expõe apenas métodos nomeados, um objeto por recurso;
 * - nunca expõe `ipcRenderer`, `send` ou `invoke` genérico;
 * - este arquivo é empacotado pelo esbuild porque `sandbox: true` limita o `require`
 *   do preload aos módulos internos do Electron.
 */
const api: PreloadApi = {
  app: {
    version: (): Promise<ApiResult<string>> =>
      ipcRenderer.invoke(IpcChannels.appVersion) as Promise<ApiResult<string>>,
  },
  auth: {
    login: (input: LoginInputDto): Promise<ApiResult<SessionDto>> =>
      ipcRenderer.invoke(IpcChannels.authLogin, input) as Promise<ApiResult<SessionDto>>,
    logout: (): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.authLogout) as Promise<ApiResult<void>>,
    session: (): Promise<ApiResult<SessionDto | null>> =>
      ipcRenderer.invoke(IpcChannels.authSession) as Promise<ApiResult<SessionDto | null>>,
    adminPing: (): Promise<ApiResult<{ pong: true }>> =>
      ipcRenderer.invoke(IpcChannels.authAdminPing) as Promise<ApiResult<{ pong: true }>>,
  },
  users: {
    list: (query?: UserListQueryDto): Promise<ApiResult<Paged<UserDto>>> =>
      ipcRenderer.invoke(IpcChannels.usersList, query) as Promise<ApiResult<Paged<UserDto>>>,
    get: (id: string): Promise<ApiResult<UserDto>> =>
      ipcRenderer.invoke(IpcChannels.usersGet, { id }) as Promise<ApiResult<UserDto>>,
    create: (input: UserCreateInputDto): Promise<ApiResult<UserDto>> =>
      ipcRenderer.invoke(IpcChannels.usersCreate, input) as Promise<ApiResult<UserDto>>,
    update: (input: UserUpdateInputDto): Promise<ApiResult<UserDto>> =>
      ipcRenderer.invoke(IpcChannels.usersUpdate, input) as Promise<ApiResult<UserDto>>,
    delete: (id: string): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.usersDelete, { id }) as Promise<ApiResult<void>>,
  },
  students: {
    list: (query?: StudentListQueryDto): Promise<ApiResult<Paged<StudentDto>>> =>
      ipcRenderer.invoke(IpcChannels.studentsList, query) as Promise<ApiResult<Paged<StudentDto>>>,
    get: (id: string): Promise<ApiResult<StudentDto>> =>
      ipcRenderer.invoke(IpcChannels.studentsGet, { id }) as Promise<ApiResult<StudentDto>>,
    create: (input: StudentCreateInputDto): Promise<ApiResult<StudentDto>> =>
      ipcRenderer.invoke(IpcChannels.studentsCreate, input) as Promise<ApiResult<StudentDto>>,
    update: (input: StudentUpdateInputDto): Promise<ApiResult<StudentDto>> =>
      ipcRenderer.invoke(IpcChannels.studentsUpdate, input) as Promise<ApiResult<StudentDto>>,
    delete: (id: string): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.studentsDelete, { id }) as Promise<ApiResult<void>>,
  },
  instructors: {
    list: (query?: InstructorListQueryDto): Promise<ApiResult<Paged<InstructorDto>>> =>
      ipcRenderer.invoke(IpcChannels.instructorsList, query) as Promise<ApiResult<Paged<InstructorDto>>>,
    get: (id: string): Promise<ApiResult<InstructorDto>> =>
      ipcRenderer.invoke(IpcChannels.instructorsGet, { id }) as Promise<ApiResult<InstructorDto>>,
    create: (input: InstructorCreateInputDto): Promise<ApiResult<InstructorDto>> =>
      ipcRenderer.invoke(IpcChannels.instructorsCreate, input) as Promise<ApiResult<InstructorDto>>,
    update: (input: InstructorUpdateInputDto): Promise<ApiResult<InstructorDto>> =>
      ipcRenderer.invoke(IpcChannels.instructorsUpdate, input) as Promise<ApiResult<InstructorDto>>,
    delete: (id: string): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.instructorsDelete, { id }) as Promise<ApiResult<void>>,
  },
  vehicles: {
    list: (query?: VehicleListQueryDto): Promise<ApiResult<Paged<VehicleDto>>> =>
      ipcRenderer.invoke(IpcChannels.vehiclesList, query) as Promise<ApiResult<Paged<VehicleDto>>>,
    get: (id: string): Promise<ApiResult<VehicleDto>> =>
      ipcRenderer.invoke(IpcChannels.vehiclesGet, { id }) as Promise<ApiResult<VehicleDto>>,
    create: (input: VehicleCreateInputDto): Promise<ApiResult<VehicleDto>> =>
      ipcRenderer.invoke(IpcChannels.vehiclesCreate, input) as Promise<ApiResult<VehicleDto>>,
    update: (input: VehicleUpdateInputDto): Promise<ApiResult<VehicleDto>> =>
      ipcRenderer.invoke(IpcChannels.vehiclesUpdate, input) as Promise<ApiResult<VehicleDto>>,
    delete: (id: string): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.vehiclesDelete, { id }) as Promise<ApiResult<void>>,
  },
  categories: {
    list: (): Promise<ApiResult<readonly CategoryDto[]>> =>
      ipcRenderer.invoke(IpcChannels.categoriesList) as Promise<ApiResult<readonly CategoryDto[]>>,
    create: (input: CategoryCreateInputDto): Promise<ApiResult<CategoryDto>> =>
      ipcRenderer.invoke(IpcChannels.categoriesCreate, input) as Promise<ApiResult<CategoryDto>>,
    update: (input: CategoryUpdateInputDto): Promise<ApiResult<CategoryDto>> =>
      ipcRenderer.invoke(IpcChannels.categoriesUpdate, input) as Promise<ApiResult<CategoryDto>>,
    delete: (id: string): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.categoriesDelete, { id }) as Promise<ApiResult<void>>,
  },
  maintenances: {
    list: (query?: MaintenanceListQueryDto): Promise<ApiResult<Paged<MaintenanceDto>>> =>
      ipcRenderer.invoke(IpcChannels.maintenancesList, query) as Promise<ApiResult<Paged<MaintenanceDto>>>,
    get: (id: string): Promise<ApiResult<MaintenanceDto>> =>
      ipcRenderer.invoke(IpcChannels.maintenancesGet, { id }) as Promise<ApiResult<MaintenanceDto>>,
    create: (input: MaintenanceCreateInputDto): Promise<ApiResult<MaintenanceDto>> =>
      ipcRenderer.invoke(IpcChannels.maintenancesCreate, input) as Promise<ApiResult<MaintenanceDto>>,
    update: (input: MaintenanceUpdateInputDto): Promise<ApiResult<MaintenanceDto>> =>
      ipcRenderer.invoke(IpcChannels.maintenancesUpdate, input) as Promise<ApiResult<MaintenanceDto>>,
    cancel: (id: string): Promise<ApiResult<MaintenanceDto>> =>
      ipcRenderer.invoke(IpcChannels.maintenancesCancel, { id }) as Promise<ApiResult<MaintenanceDto>>,
  },
  lessons: {
    list: (query?: PracticalLessonListQueryDto): Promise<ApiResult<Paged<PracticalLessonDto>>> =>
      ipcRenderer.invoke(IpcChannels.lessonsList, query) as Promise<ApiResult<Paged<PracticalLessonDto>>>,
    get: (id: string): Promise<ApiResult<PracticalLessonDto>> =>
      ipcRenderer.invoke(IpcChannels.lessonsGet, { id }) as Promise<ApiResult<PracticalLessonDto>>,
    schedule: (input: PracticalLessonScheduleInputDto): Promise<ApiResult<PracticalLessonDto>> =>
      ipcRenderer.invoke(IpcChannels.lessonsSchedule, input) as Promise<ApiResult<PracticalLessonDto>>,
    reschedule: (input: PracticalLessonRescheduleInputDto): Promise<ApiResult<PracticalLessonDto>> =>
      ipcRenderer.invoke(IpcChannels.lessonsReschedule, input) as Promise<ApiResult<PracticalLessonDto>>,
    updateStatus: (input: PracticalLessonUpdateStatusInputDto): Promise<ApiResult<PracticalLessonDto>> =>
      ipcRenderer.invoke(IpcChannels.lessonsUpdateStatus, input) as Promise<ApiResult<PracticalLessonDto>>,
  },
  theoryClasses: {
    list: (query?: TheoryClassListQueryDto): Promise<ApiResult<Paged<TheoryClassDto>>> =>
      ipcRenderer.invoke(IpcChannels.theoryClassesList, query) as Promise<ApiResult<Paged<TheoryClassDto>>>,
    get: (id: string): Promise<ApiResult<TheoryClassDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryClassesGet, { id }) as Promise<ApiResult<TheoryClassDto>>,
    create: (input: TheoryClassCreateInputDto): Promise<ApiResult<TheoryClassDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryClassesCreate, input) as Promise<ApiResult<TheoryClassDto>>,
    update: (input: TheoryClassUpdateInputDto): Promise<ApiResult<TheoryClassDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryClassesUpdate, input) as Promise<ApiResult<TheoryClassDto>>,
    cancel: (id: string): Promise<ApiResult<TheoryClassDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryClassesCancel, { id }) as Promise<ApiResult<TheoryClassDto>>,
  },
  theoryEnrollments: {
    list: (theoryClassId: string): Promise<ApiResult<readonly TheoryEnrollmentDto[]>> =>
      ipcRenderer.invoke(IpcChannels.theoryEnrollmentsList, { theoryClassId }) as Promise<ApiResult<readonly TheoryEnrollmentDto[]>>,
    enroll: (input: TheoryEnrollInputDto): Promise<ApiResult<TheoryEnrollmentDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryEnrollmentsEnroll, input) as Promise<ApiResult<TheoryEnrollmentDto>>,
    unenroll: (input: TheoryEnrollInputDto): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.theoryEnrollmentsUnenroll, input) as Promise<ApiResult<void>>,
    setAttendance: (input: TheoryAttendanceInputDto): Promise<ApiResult<TheoryEnrollmentDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryEnrollmentsAttendance, input) as Promise<ApiResult<TheoryEnrollmentDto>>,
  },
  theoryExams: {
    list: (query?: TheoryExamListQueryDto): Promise<ApiResult<Paged<TheoryExamDto>>> =>
      ipcRenderer.invoke(IpcChannels.theoryExamsList, query) as Promise<ApiResult<Paged<TheoryExamDto>>>,
    create: (input: TheoryExamCreateInputDto): Promise<ApiResult<TheoryExamDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryExamsCreate, input) as Promise<ApiResult<TheoryExamDto>>,
    update: (input: TheoryExamUpdateInputDto): Promise<ApiResult<TheoryExamDto>> =>
      ipcRenderer.invoke(IpcChannels.theoryExamsUpdate, input) as Promise<ApiResult<TheoryExamDto>>,
    delete: (id: string): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.theoryExamsDelete, { id }) as Promise<ApiResult<void>>,
  },
  learningLicenses: {
    list: (query?: LearningLicenseListQueryDto): Promise<ApiResult<Paged<LearningLicenseDto>>> =>
      ipcRenderer.invoke(IpcChannels.learningLicensesList, query) as Promise<ApiResult<Paged<LearningLicenseDto>>>,
    create: (input: LearningLicenseCreateInputDto): Promise<ApiResult<LearningLicenseDto>> =>
      ipcRenderer.invoke(IpcChannels.learningLicensesCreate, input) as Promise<ApiResult<LearningLicenseDto>>,
    update: (input: LearningLicenseUpdateInputDto): Promise<ApiResult<LearningLicenseDto>> =>
      ipcRenderer.invoke(IpcChannels.learningLicensesUpdate, input) as Promise<ApiResult<LearningLicenseDto>>,
    cancel: (id: string): Promise<ApiResult<LearningLicenseDto>> =>
      ipcRenderer.invoke(IpcChannels.learningLicensesCancel, { id }) as Promise<ApiResult<LearningLicenseDto>>,
  },
  notifications: {
    list: (query?: NotificationListQueryDto): Promise<ApiResult<Paged<NotificationDto>>> =>
      ipcRenderer.invoke(IpcChannels.notificationsList, query) as Promise<ApiResult<Paged<NotificationDto>>>,
    markRead: (id: string): Promise<ApiResult<void>> =>
      ipcRenderer.invoke(IpcChannels.notificationsMarkRead, { id }) as Promise<ApiResult<void>>,
    unreadCount: (): Promise<ApiResult<number>> =>
      ipcRenderer.invoke(IpcChannels.notificationsUnreadCount) as Promise<ApiResult<number>>,
  },
  evaluations: {
    list: (query?: EvaluationListQueryDto): Promise<ApiResult<Paged<EvaluationDto>>> =>
      ipcRenderer.invoke(IpcChannels.evaluationsList, query) as Promise<ApiResult<Paged<EvaluationDto>>>,
    create: (input: EvaluationCreateInputDto): Promise<ApiResult<EvaluationDto>> =>
      ipcRenderer.invoke(IpcChannels.evaluationsCreate, input) as Promise<ApiResult<EvaluationDto>>,
  },
  reports: {
    student: (studentId?: string): Promise<ApiResult<StudentReportViewDto>> =>
      ipcRenderer.invoke(IpcChannels.reportsStudent, { studentId }) as Promise<ApiResult<StudentReportViewDto>>,
  },
  settings: {
    list: (): Promise<ApiResult<readonly SettingDto[]>> =>
      ipcRenderer.invoke(IpcChannels.settingsList) as Promise<ApiResult<readonly SettingDto[]>>,
    update: (input: SettingUpdateInputDto): Promise<ApiResult<SettingDto>> =>
      ipcRenderer.invoke(IpcChannels.settingsUpdate, input) as Promise<ApiResult<SettingDto>>,
  },
  lookups: {
    holidays: (year: number): Promise<ApiResult<readonly HolidayDto[]>> =>
      ipcRenderer.invoke(IpcChannels.lookupsHolidays, { year }) as Promise<ApiResult<readonly HolidayDto[]>>,
    cep: (cep: string): Promise<ApiResult<AddressLookupDto>> =>
      ipcRenderer.invoke(IpcChannels.lookupsCep, { cep }) as Promise<ApiResult<AddressLookupDto>>,
    fipe: (input: FipeLookupInputDto): Promise<ApiResult<FipeQuoteDto>> =>
      ipcRenderer.invoke(IpcChannels.lookupsFipe, input) as Promise<ApiResult<FipeQuoteDto>>,
  },
};

contextBridge.exposeInMainWorld('api', api);
