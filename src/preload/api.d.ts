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

/** API de diagnóstico da aplicação, exposta ao renderer. */
export interface AppApi {
  /** Versão do Electron/da aplicação, lida no processo principal. */
  readonly version: () => Promise<ApiResult<string>>;
}

export interface AuthApi {
  readonly login: (input: LoginInputDto) => Promise<ApiResult<SessionDto>>;
  readonly logout: () => Promise<ApiResult<void>>;
  readonly session: () => Promise<ApiResult<SessionDto | null>>;
  /** Diagnóstico protegido por RBAC admin. */
  readonly adminPing: () => Promise<ApiResult<{ pong: true }>>;
}

export interface UsersApi {
  readonly list: (query?: UserListQueryDto) => Promise<ApiResult<Paged<UserDto>>>;
  readonly get: (id: string) => Promise<ApiResult<UserDto>>;
  readonly create: (input: UserCreateInputDto) => Promise<ApiResult<UserDto>>;
  readonly update: (input: UserUpdateInputDto) => Promise<ApiResult<UserDto>>;
  readonly delete: (id: string) => Promise<ApiResult<void>>;
}

export interface StudentsApi {
  readonly list: (query?: StudentListQueryDto) => Promise<ApiResult<Paged<StudentDto>>>;
  readonly get: (id: string) => Promise<ApiResult<StudentDto>>;
  readonly create: (input: StudentCreateInputDto) => Promise<ApiResult<StudentDto>>;
  readonly update: (input: StudentUpdateInputDto) => Promise<ApiResult<StudentDto>>;
  readonly delete: (id: string) => Promise<ApiResult<void>>;
}

export interface InstructorsApi {
  readonly list: (query?: InstructorListQueryDto) => Promise<ApiResult<Paged<InstructorDto>>>;
  readonly get: (id: string) => Promise<ApiResult<InstructorDto>>;
  readonly create: (input: InstructorCreateInputDto) => Promise<ApiResult<InstructorDto>>;
  readonly update: (input: InstructorUpdateInputDto) => Promise<ApiResult<InstructorDto>>;
  readonly delete: (id: string) => Promise<ApiResult<void>>;
}

export interface VehiclesApi {
  readonly list: (query?: VehicleListQueryDto) => Promise<ApiResult<Paged<VehicleDto>>>;
  readonly get: (id: string) => Promise<ApiResult<VehicleDto>>;
  readonly create: (input: VehicleCreateInputDto) => Promise<ApiResult<VehicleDto>>;
  readonly update: (input: VehicleUpdateInputDto) => Promise<ApiResult<VehicleDto>>;
  readonly delete: (id: string) => Promise<ApiResult<void>>;
}

/** Categorias: leitura para qualquer sessão; escrita apenas admin. */
export interface CategoriesApi {
  readonly list: () => Promise<ApiResult<readonly CategoryDto[]>>;
  readonly create: (input: CategoryCreateInputDto) => Promise<ApiResult<CategoryDto>>;
  readonly update: (input: CategoryUpdateInputDto) => Promise<ApiResult<CategoryDto>>;
  /** Desativa a categoria (exclusão lógica, idempotente). */
  readonly delete: (id: string) => Promise<ApiResult<void>>;
}

/** Manutenções de veículos (admin). Cancelar é a exclusão lógica. */
export interface MaintenancesApi {
  readonly list: (query?: MaintenanceListQueryDto) => Promise<ApiResult<Paged<MaintenanceDto>>>;
  readonly get: (id: string) => Promise<ApiResult<MaintenanceDto>>;
  readonly create: (input: MaintenanceCreateInputDto) => Promise<ApiResult<MaintenanceDto>>;
  readonly update: (input: MaintenanceUpdateInputDto) => Promise<ApiResult<MaintenanceDto>>;
  readonly cancel: (id: string) => Promise<ApiResult<MaintenanceDto>>;
}

/**
 * Aulas práticas. Leitura: qualquer perfil (instrutor/aluno veem só as suas, filtrado no main).
 * Agendar/remarcar: admin. Mudar status: admin e instrutor (somente as próprias aulas).
 */
export interface LessonsApi {
  readonly list: (query?: PracticalLessonListQueryDto) => Promise<ApiResult<Paged<PracticalLessonDto>>>;
  readonly get: (id: string) => Promise<ApiResult<PracticalLessonDto>>;
  readonly schedule: (input: PracticalLessonScheduleInputDto) => Promise<ApiResult<PracticalLessonDto>>;
  readonly reschedule: (input: PracticalLessonRescheduleInputDto) => Promise<ApiResult<PracticalLessonDto>>;
  readonly updateStatus: (input: PracticalLessonUpdateStatusInputDto) => Promise<ApiResult<PracticalLessonDto>>;
}

/** Módulo teórico (admin): turmas com limite de 15 alunos (RN-09). Cancelar é a exclusão lógica. */
export interface TheoryClassesApi {
  readonly list: (query?: TheoryClassListQueryDto) => Promise<ApiResult<Paged<TheoryClassDto>>>;
  readonly get: (id: string) => Promise<ApiResult<TheoryClassDto>>;
  readonly create: (input: TheoryClassCreateInputDto) => Promise<ApiResult<TheoryClassDto>>;
  readonly update: (input: TheoryClassUpdateInputDto) => Promise<ApiResult<TheoryClassDto>>;
  readonly cancel: (id: string) => Promise<ApiResult<TheoryClassDto>>;
}

export interface TheoryEnrollmentsApi {
  readonly list: (theoryClassId: string) => Promise<ApiResult<readonly TheoryEnrollmentDto[]>>;
  readonly enroll: (input: TheoryEnrollInputDto) => Promise<ApiResult<TheoryEnrollmentDto>>;
  /** Cancela a matrícula e libera a vaga. */
  readonly unenroll: (input: TheoryEnrollInputDto) => Promise<ApiResult<void>>;
  readonly setAttendance: (input: TheoryAttendanceInputDto) => Promise<ApiResult<TheoryEnrollmentDto>>;
}

export interface TheoryExamsApi {
  readonly list: (query?: TheoryExamListQueryDto) => Promise<ApiResult<Paged<TheoryExamDto>>>;
  readonly create: (input: TheoryExamCreateInputDto) => Promise<ApiResult<TheoryExamDto>>;
  readonly update: (input: TheoryExamUpdateInputDto) => Promise<ApiResult<TheoryExamDto>>;
  readonly delete: (id: string) => Promise<ApiResult<void>>;
}

/** Licença de Aprendizagem. Cancelar é a exclusão lógica (evidência legal não é apagada). */
export interface LearningLicensesApi {
  readonly list: (query?: LearningLicenseListQueryDto) => Promise<ApiResult<Paged<LearningLicenseDto>>>;
  readonly create: (input: LearningLicenseCreateInputDto) => Promise<ApiResult<LearningLicenseDto>>;
  readonly update: (input: LearningLicenseUpdateInputDto) => Promise<ApiResult<LearningLicenseDto>>;
  readonly cancel: (id: string) => Promise<ApiResult<LearningLicenseDto>>;
}

/** Notificações internas (RN-11). Aluno vê as suas; admin vê o log completo. */
export interface NotificationsApi {
  readonly list: (query?: NotificationListQueryDto) => Promise<ApiResult<Paged<NotificationDto>>>;
  readonly markRead: (id: string) => Promise<ApiResult<void>>;
  readonly unreadCount: () => Promise<ApiResult<number>>;
}

/** Avaliações de desempenho: admin e instrutor registram (aula realizada); todos leem o seu escopo. */
export interface EvaluationsApi {
  readonly list: (query?: EvaluationListQueryDto) => Promise<ApiResult<Paged<EvaluationDto>>>;
  readonly create: (input: EvaluationCreateInputDto) => Promise<ApiResult<EvaluationDto>>;
}

/** Relatório individual (RN-12). Aluno recebe sempre o próprio; admin informa o aluno. */
export interface ReportsApi {
  readonly student: (studentId?: string) => Promise<ApiResult<StudentReportViewDto>>;
}

/** Parâmetros legais e de negócio (admin). O piso federal é somente leitura (`editable: false`). */
export interface SettingsApi {
  readonly list: () => Promise<ApiResult<readonly SettingDto[]>>;
  readonly update: (input: SettingUpdateInputDto) => Promise<ApiResult<SettingDto>>;
}

/** Consultas a APIs externas executadas no main: CEP (ViaCEP) e FIPE (BrasilAPI). */
export interface LookupsApi {
  readonly holidays: (year: number) => Promise<ApiResult<readonly HolidayDto[]>>;
  readonly cep: (cep: string) => Promise<ApiResult<AddressLookupDto>>;
  readonly fipe: (input: FipeLookupInputDto) => Promise<ApiResult<FipeQuoteDto>>;
}

/**
 * Superfície completa exposta por `contextBridge.exposeInMainWorld('api', ...)`.
 *
 * Cada recurso do domínio (students, vehicles, lessons...) vira uma propriedade nova.
 * Nunca expor `ipcRenderer`, `send` ou um `invoke` genérico (ADR-004).
 */
export interface PreloadApi {
  readonly app: AppApi;
  readonly auth: AuthApi;
  readonly users: UsersApi;
  readonly students: StudentsApi;
  readonly instructors: InstructorsApi;
  readonly vehicles: VehiclesApi;
  readonly categories: CategoriesApi;
  readonly maintenances: MaintenancesApi;
  readonly lessons: LessonsApi;
  readonly theoryClasses: TheoryClassesApi;
  readonly theoryEnrollments: TheoryEnrollmentsApi;
  readonly theoryExams: TheoryExamsApi;
  readonly learningLicenses: LearningLicensesApi;
  readonly notifications: NotificationsApi;
  readonly evaluations: EvaluationsApi;
  readonly reports: ReportsApi;
  readonly settings: SettingsApi;
  readonly lookups: LookupsApi;
}

declare global {
  interface Window {
    readonly api: PreloadApi;
  }
}
