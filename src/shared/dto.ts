/**
 * DTOs públicos compartilhados entre `main`, `preload` e `renderer`.
 *
 * Os DTOs de domínio (aluno, instrutor, veículo, aula...) entram nas etapas seguintes.
 * Aqui ficam apenas contratos estruturais genéricos já acordados na arquitetura.
 */

export type RoleCode = 'admin' | 'instructor' | 'student';

/** Resultado paginado padrão das listagens (arquitetura, seção 5). */
export interface Paged<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly total: number;
  readonly totalPages: number;
}

export interface PagedQueryDto {
  readonly page?: number;
  readonly pageSize?: number;
  readonly search?: string;
}

/** Identificação da aplicação exposta ao renderer (diagnóstico da fundação). */
export interface AppInfoDto {
  readonly name: string;
  readonly version: string;
}

export interface LoginInputDto {
  readonly email: string;
  readonly password: string;
}

export interface SessionDto {
  readonly userId: string;
  readonly name: string;
  readonly role: RoleCode;
  readonly issuedAt: string;
  readonly expiresAt: string;
}

export interface UserDto {
  readonly id: string;
  readonly role: RoleCode;
  readonly name: string;
  readonly email: string;
  readonly isActive: boolean;
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type UserListQueryDto = PagedQueryDto;

export interface UserCreateInputDto {
  readonly role: RoleCode;
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly isActive?: boolean;
}

export interface UserUpdateInputDto {
  readonly id: string;
  readonly role?: RoleCode;
  readonly name?: string;
  readonly email?: string;
  readonly password?: string;
  readonly isActive?: boolean;
}

export type StudentStatus = 'active' | 'inactive' | 'completed' | 'cancelled';

export interface StudentDto {
  readonly id: string;
  readonly userId: string | null;
  readonly fullName: string;
  readonly cpf: string;
  readonly birthDate: string | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly cep: string | null;
  readonly street: string | null;
  readonly number: string | null;
  readonly complement: string | null;
  readonly neighborhood: string | null;
  readonly city: string | null;
  readonly state: string | null;
  readonly desiredCategoryId: string | null;
  readonly status: StudentStatus;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type StudentListQueryDto = PagedQueryDto;

export interface StudentCreateInputDto {
  readonly userId?: string | null;
  readonly fullName: string;
  readonly cpf: string;
  readonly birthDate?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly cep?: string | null;
  readonly street?: string | null;
  readonly number?: string | null;
  readonly complement?: string | null;
  readonly neighborhood?: string | null;
  readonly city?: string | null;
  readonly state?: string | null;
  readonly desiredCategoryId?: string | null;
  readonly status?: StudentStatus;
  readonly notes?: string | null;
}

export interface StudentUpdateInputDto {
  readonly id: string;
  readonly userId?: string | null;
  readonly fullName?: string;
  readonly cpf?: string;
  readonly birthDate?: string | null;
  readonly email?: string | null;
  readonly phone?: string | null;
  readonly cep?: string | null;
  readonly street?: string | null;
  readonly number?: string | null;
  readonly complement?: string | null;
  readonly neighborhood?: string | null;
  readonly city?: string | null;
  readonly state?: string | null;
  readonly desiredCategoryId?: string | null;
  readonly status?: StudentStatus;
  readonly notes?: string | null;
}

export interface CategoryDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InstructorDto {
  readonly id: string;
  readonly userId: string;
  readonly fullName: string;
  readonly cpf: string;
  readonly cnhNumber: string;
  readonly cnhCategory: string;
  readonly hireDate: string | null;
  readonly phone: string | null;
  readonly isActive: boolean;
  readonly categoryIds: readonly string[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type InstructorListQueryDto = PagedQueryDto;

export interface InstructorCreateInputDto {
  readonly userId: string;
  readonly fullName: string;
  readonly cpf: string;
  readonly cnhNumber: string;
  readonly cnhCategory: string;
  readonly hireDate?: string | null;
  readonly phone?: string | null;
  readonly isActive?: boolean;
  readonly categoryIds: readonly string[];
}

export interface InstructorUpdateInputDto {
  readonly id: string;
  readonly userId?: string;
  readonly fullName?: string;
  readonly cpf?: string;
  readonly cnhNumber?: string;
  readonly cnhCategory?: string;
  readonly hireDate?: string | null;
  readonly phone?: string | null;
  readonly isActive?: boolean;
  readonly categoryIds?: readonly string[];
}

export type VehicleStatusDto = 'available' | 'maintenance' | 'inactive';

export interface VehicleDto {
  readonly id: string;
  readonly categoryId: string;
  readonly plate: string;
  readonly brand: string;
  readonly model: string;
  readonly modelYear: number;
  readonly color: string | null;
  readonly status: VehicleStatusDto;
  readonly fipeCode: string | null;
  readonly fipeValue: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type VehicleListQueryDto = PagedQueryDto;

export interface VehicleCreateInputDto {
  readonly categoryId: string;
  readonly plate: string;
  readonly brand: string;
  readonly model: string;
  readonly modelYear: number;
  readonly color?: string | null;
  readonly status?: VehicleStatusDto;
  readonly fipeCode?: string | null;
  readonly fipeValue?: string | null;
}

export interface VehicleUpdateInputDto {
  readonly id: string;
  readonly categoryId?: string;
  readonly plate?: string;
  readonly brand?: string;
  readonly model?: string;
  readonly modelYear?: number;
  readonly color?: string | null;
  readonly status?: VehicleStatusDto;
  readonly fipeCode?: string | null;
  readonly fipeValue?: string | null;
}

export interface CategoryCreateInputDto {
  readonly code: string;
  readonly name: string;
  readonly description?: string | null;
}

/** `code` é imutável: enviar `code` neste payload resulta em erro de validação. */
export interface CategoryUpdateInputDto {
  readonly id: string;
  readonly name?: string;
  readonly description?: string | null;
  readonly isActive?: boolean;
}

export type MaintenanceTypeDto = 'preventive' | 'corrective' | 'inspection';

export type MaintenanceStatusDto = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

/** Manutenção de veículo (tabela `maintenances`). Datas em ISO 8601 UTC; custo como decimal. */
export interface MaintenanceDto {
  readonly id: string;
  readonly vehicleId: string;
  readonly vehiclePlate: string;
  readonly type: MaintenanceTypeDto;
  readonly description: string;
  readonly status: MaintenanceStatusDto;
  readonly startAt: string;
  readonly endAt: string | null;
  readonly cost: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface MaintenanceListQueryDto {
  readonly vehicleId?: string;
  readonly status?: MaintenanceStatusDto;
  readonly page?: number;
  readonly pageSize?: number;
}

export interface MaintenanceCreateInputDto {
  readonly vehicleId: string;
  readonly type: MaintenanceTypeDto;
  readonly description: string;
  readonly startAt: string;
  readonly endAt?: string | null;
  /** Decimal com até 2 casas, ex.: "1200.00". Nunca float. */
  readonly cost?: string | null;
  readonly notes?: string | null;
}

export interface MaintenanceUpdateInputDto {
  readonly id: string;
  readonly type?: MaintenanceTypeDto;
  readonly description?: string;
  readonly startAt?: string;
  readonly endAt?: string | null;
  readonly cost?: string | null;
  readonly notes?: string | null;
  readonly status?: MaintenanceStatusDto;
}

export type LessonStatusDto =
  | 'scheduled'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'rescheduled';

/** Aula prática individual (tabela `practical_lessons`). Datas em ISO 8601 UTC. */
export interface PracticalLessonDto {
  readonly id: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly instructorId: string;
  readonly instructorName: string;
  readonly vehicleId: string;
  readonly vehiclePlate: string;
  readonly categoryId: string;
  readonly categoryCode: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly status: LessonStatusDto;
  readonly notes: string | null;
  readonly rescheduledFromId: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Presente só nas respostas de agendar/remarcar: aviso se o clima não foi consultado (RN-08). */
  readonly weatherWarning?: string | null;
}

export interface PracticalLessonListQueryDto {
  /** Início do intervalo (ISO 8601 com fuso). Filtra por `start_at >= from`. */
  readonly from?: string;
  /** Fim do intervalo (ISO 8601 com fuso). Filtra por `start_at <= to`. */
  readonly to?: string;
  readonly instructorId?: string;
  readonly vehicleId?: string;
  readonly studentId?: string;
  readonly status?: LessonStatusDto;
  readonly page?: number;
  readonly pageSize?: number;
}

export interface PracticalLessonScheduleInputDto {
  readonly studentId: string;
  readonly instructorId: string;
  readonly vehicleId: string;
  /** Categoria da aula (id de `categories`). A resolução do código ocorre na aplicação. */
  readonly categoryId: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly notes?: string | null;
  /** Aula de moto sem previsão do tempo: o admin confirma que quer seguir mesmo assim. */
  readonly confirmWeatherUnavailable?: boolean;
}

export interface PracticalLessonRescheduleInputDto {
  readonly id: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly reason?: string | null;
  readonly confirmWeatherUnavailable?: boolean;
}

export interface PracticalLessonUpdateStatusInputDto {
  readonly id: string;
  readonly status: LessonStatusDto;
  readonly reason?: string | null;
}


// ---------------------------------------------------------------------------------------------
// Módulo teórico: turmas, matrículas, exames e licenças de aprendizagem
// ---------------------------------------------------------------------------------------------

export type TheoryClassStatusDto = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type TheoryAttendanceDto = 'enrolled' | 'present' | 'absent' | 'cancelled';
export type LearningLicenseStatusDto = 'issued' | 'expired' | 'cancelled' | 'suspended';

export interface TheoryClassDto {
  readonly id: string;
  readonly instructorId: string;
  readonly instructorName: string;
  readonly subject: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly capacity: number;
  readonly enrolledCount: number;
  readonly status: TheoryClassStatusDto;
  readonly location: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Aviso não bloqueante (ex.: calendário de feriados indisponível). Só em criar/editar. */
  readonly warning?: string | null;
}

export interface TheoryClassListQueryDto extends PagedQueryDto {
  readonly status?: TheoryClassStatusDto;
  readonly instructorId?: string;
  readonly from?: string;
  readonly to?: string;
}

export interface TheoryClassCreateInputDto {
  readonly instructorId: string;
  readonly subject: string;
  readonly startAt: string;
  readonly endAt: string;
  /** Padrão 15 (RN-09); nunca acima de 15. */
  readonly capacity?: number;
  readonly location?: string | null;
  readonly notes?: string | null;
  /** Confirma criar a turma mesmo que a data caia em feriado nacional. */
  readonly confirmHoliday?: boolean;
}

export interface TheoryClassUpdateInputDto {
  readonly id: string;
  readonly instructorId?: string;
  readonly subject?: string;
  readonly startAt?: string;
  readonly endAt?: string;
  readonly capacity?: number;
  readonly status?: TheoryClassStatusDto;
  readonly location?: string | null;
  readonly notes?: string | null;
  readonly confirmHoliday?: boolean;
}

export interface TheoryEnrollmentDto {
  readonly id: string;
  readonly theoryClassId: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly attendanceStatus: TheoryAttendanceDto;
  readonly enrolledAt: string;
}

export interface TheoryEnrollInputDto {
  readonly theoryClassId: string;
  readonly studentId: string;
}

export interface TheoryAttendanceInputDto extends TheoryEnrollInputDto {
  readonly attendanceStatus: TheoryAttendanceDto;
}

export interface TheoryExamDto {
  readonly id: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly score: number;
  readonly questions: number;
  readonly minCorrect: number;
  readonly attempt: number;
  readonly approved: boolean;
  readonly takenAt: string;
  readonly approvedAt: string | null;
  readonly source: string;
  readonly evidenceReference: string | null;
  readonly notes: string | null;
}

export interface TheoryExamListQueryDto extends PagedQueryDto {
  readonly studentId?: string;
}

/** `approved` e `attempt` nunca vêm do renderer: o main calcula a partir de acertos e mínimo. */
export interface TheoryExamCreateInputDto {
  readonly studentId: string;
  readonly score: number;
  readonly questions?: number;
  readonly minCorrect?: number;
  readonly takenAt: string;
  readonly source?: string | null;
  readonly evidenceReference?: string | null;
  readonly notes?: string | null;
}

export interface TheoryExamUpdateInputDto {
  readonly id: string;
  readonly evidenceReference?: string | null;
  readonly notes?: string | null;
}

export interface LearningLicenseDto {
  readonly id: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly categoryId: string;
  readonly categoryCode: string;
  readonly theoryExamId: string | null;
  readonly licenseNumber: string | null;
  readonly status: LearningLicenseStatusDto;
  readonly issuedAt: string;
  readonly expiresAt: string | null;
  readonly notes: string | null;
}

export interface LearningLicenseListQueryDto extends PagedQueryDto {
  readonly studentId?: string;
  readonly status?: LearningLicenseStatusDto;
}

export interface LearningLicenseCreateInputDto {
  readonly studentId: string;
  readonly categoryId: string;
  readonly licenseNumber?: string | null;
  readonly issuedAt: string;
  readonly expiresAt?: string | null;
  readonly notes?: string | null;
}

export interface LearningLicenseUpdateInputDto {
  readonly id: string;
  readonly licenseNumber?: string | null;
  readonly status?: LearningLicenseStatusDto;
  readonly expiresAt?: string | null;
  readonly notes?: string | null;
}

// ---------------------------------------------------------------------------------------------
// Consultas externas (ADR-005): CEP (ViaCEP) e valor de referência FIPE (BrasilAPI)
// ---------------------------------------------------------------------------------------------

export interface AddressLookupDto {
  readonly cep: string;
  readonly street: string;
  readonly complement: string;
  readonly neighborhood: string;
  readonly city: string;
  readonly state: string;
}

export interface FipeLookupInputDto {
  /** Formato `000000-0`. */
  readonly fipeCode: string;
  readonly modelYear?: number;
}

export interface FipeQuoteDto {
  readonly fipeCode: string;
  readonly brand: string;
  readonly model: string;
  readonly modelYear: number;
  readonly fuel: string;
  readonly referenceMonth: string;
  /** Decimal com 2 casas, ex.: `"62000.00"`. */
  readonly value: string;
}

// ---------------------------------------------------------------------------------------------
// Notificações, avaliações de desempenho e relatório individual (RN-11, RN-12)
// ---------------------------------------------------------------------------------------------

export type NotificationTypeDto = 'reminder' | 'performance' | 'reschedule' | 'general';
export type NotificationStatusDto = 'pending' | 'sent' | 'failed' | 'cancelled';
export type PerformanceLevelDto = 'excellent' | 'good' | 'regular' | 'needs_attention';

export interface NotificationDto {
  readonly id: string;
  readonly studentId: string | null;
  readonly practicalLessonId: string | null;
  readonly type: NotificationTypeDto;
  readonly status: NotificationStatusDto;
  readonly subject: string | null;
  readonly message: string;
  readonly scheduledFor: string | null;
  readonly sentAt: string | null;
  readonly readAt: string | null;
  readonly createdAt: string;
}

export interface NotificationListQueryDto extends PagedQueryDto {
  readonly unreadOnly?: boolean;
}

export interface EvaluationDto {
  readonly id: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly practicalLessonId: string | null;
  readonly instructorName: string | null;
  readonly score: number | null;
  readonly performanceLevel: PerformanceLevelDto | null;
  readonly strengths: string | null;
  readonly weaknesses: string | null;
  readonly notes: string | null;
  readonly evaluatedAt: string;
}

/** O nível de desempenho é calculado no main a partir da nota; aluno e instrutor vêm da aula. */
export interface EvaluationCreateInputDto {
  readonly lessonId: string;
  /** Escala de 0 a 10. */
  readonly score: number;
  readonly strengths?: string | null;
  readonly weaknesses?: string | null;
  readonly notes?: string | null;
}

export interface EvaluationListQueryDto extends PagedQueryDto {
  readonly studentId?: string;
}

export interface StudentReportViewDto {
  readonly studentId: string;
  readonly studentName: string;
  readonly generatedAt: string;
  readonly practicalLessons: {
    readonly total: number;
    readonly completed: number;
    readonly cancelled: number;
    readonly scheduled: number;
  };
  readonly theoryEnrollments: { readonly total: number };
  readonly evaluations: ReadonlyArray<{
    readonly id: string;
    readonly score?: number;
    readonly notes?: string;
    readonly evaluatedAt: string;
  }>;
  readonly notes: readonly string[];
}

// ---------------------------------------------------------------------------------------------
// Parâmetros legais e de negócio (US-37)
// ---------------------------------------------------------------------------------------------

export interface SettingDto {
  readonly id: string;
  readonly key: string;
  readonly scope: 'federal' | 'state' | 'client' | 'project';
  readonly uf: string | null;
  readonly valueType: string;
  readonly value: string;
  readonly description: string | null;
  readonly legalReference: string | null;
  /** `false` para o piso federal (somente leitura). */
  readonly editable: boolean;
  readonly updatedAt: string;
}

export interface SettingUpdateInputDto {
  readonly id: string;
  readonly value: string | number | boolean;
  readonly reason?: string | null;
}

export interface HolidayDto {
  /** `YYYY-MM-DD`. */
  readonly date: string;
  readonly name: string;
}

