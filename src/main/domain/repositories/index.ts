import type {
  CategoryCode,
  HabilitationProcessType,
  LearningLicenseStatus,
  LessonStatus,
  VehicleStatus,
} from '../enums';
import type { DateRange } from '../value-objects';
import type { PagedQuery, PagedResult } from './admin';

export interface StudentRecord {
  id: string;
  name: string;
  theoryExamApproved: boolean;
  learningLicenseIssued: boolean;
  habilitationProcessType: HabilitationProcessType;
}

export interface InstructorRecord {
  id: string;
  name: string;
  authorizedCategories: readonly CategoryCode[];
  active: boolean;
}

export interface VehicleRecord {
  id: string;
  plate: string;
  category: CategoryCode;
  status: VehicleStatus;
}

export interface PracticalLessonRecord {
  id: string;
  studentId: string;
  instructorId: string;
  vehicleId: string;
  category: CategoryCode;
  period: DateRange;
  status: LessonStatus;
  notes?: string;
  rescheduledFromId?: string;
}

/** Dados de clima aplicados no agendamento (RN-06..RN-08), persistidos para auditoria. */
export interface PracticalLessonWeatherSnapshot {
  readonly condition: string;
  readonly rainProbabilityPercent?: number;
  readonly floodRisk: boolean;
}

/**
 * Dados de uma aula nova. Não carrega `id`: o banco gera a chave e o repositório
 * devolve o registro persistido (contrato do agendamento).
 */
export interface PracticalLessonDraft {
  studentId: string;
  instructorId: string;
  vehicleId: string;
  category: CategoryCode;
  period: DateRange;
  status: LessonStatus;
  notes?: string;
  rescheduledFromId?: string;
  weather?: PracticalLessonWeatherSnapshot;
}

/**
 * Projeção de leitura com os nomes/placa já resolvidos para o DTO de listagem.
 * Evita N+1 na camada de apresentação.
 */
export interface PracticalLessonDetailRecord extends PracticalLessonRecord {
  studentName: string;
  instructorName: string;
  vehiclePlate: string;
  categoryId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface LessonStatusChange {
  readonly from: LessonStatus;
  readonly to: LessonStatus;
  readonly reason?: string;
  readonly changedByUserId?: string;
  readonly changedAt: Date;
}

/** Entrada de histórico em lote (RN-07), associada à aula correspondente. */
export interface LessonStatusHistoryEntry extends LessonStatusChange {
  readonly lessonId: string;
}

export interface PracticalLessonListQuery extends PagedQuery {
  readonly from?: Date;
  readonly to?: Date;
  readonly instructorId?: string;
  readonly vehicleId?: string;
  readonly studentId?: string;
  readonly status?: LessonStatus;
}

export interface TheoryClassRecord {
  id: string;
  instructorId: string;
  period: DateRange;
  capacity: number;
  enrolledStudentIds: readonly string[];
}

export interface TheoryExamRecord {
  id: string;
  studentId: string;
  score: number;
  questions: number;
  minCorrect: number;
  approved: boolean;
  takenAt: Date;
}

export interface LearningLicenseRecord {
  id: string;
  studentId: string;
  category: CategoryCode;
  status: LearningLicenseStatus;
  issuedAt: Date;
  expiresAt: Date | null;
}

export interface StudentEvaluationRecord {
  id: string;
  studentId: string;
  practicalLessonId?: string;
  instructorId?: string;
  score?: number;
  notes?: string;
  evaluatedAt: Date;
}

export interface StudentRepository {
  findById(id: string): Promise<StudentRecord | null>;
  /** Resolve o aluno vinculado ao usuário autenticado (RBAC de leitura no main). */
  findByUserId(userId: string): Promise<StudentRecord | null>;
}

export interface InstructorRepository {
  findById(id: string): Promise<InstructorRecord | null>;
  /** Resolve o instrutor vinculado ao usuário autenticado (RBAC de leitura no main). */
  findByUserId(userId: string): Promise<InstructorRecord | null>;
}

export interface VehicleRepository {
  findById(id: string): Promise<VehicleRecord | null>;
}

export interface PracticalLessonRepository {
  findById(id: string): Promise<PracticalLessonRecord | null>;
  findDetailById(id: string): Promise<PracticalLessonDetailRecord | null>;
  listByInstructorAndPeriod(instructorId: string, period: DateRange): Promise<readonly PracticalLessonRecord[]>;
  listByVehicleAndPeriod(vehicleId: string, period: DateRange): Promise<readonly PracticalLessonRecord[]>;
  listByStudentAndPeriod(studentId: string, period: DateRange): Promise<readonly PracticalLessonRecord[]>;
  listByPeriod(period: DateRange): Promise<readonly PracticalLessonRecord[]>;
  listByStudent(studentId: string): Promise<readonly PracticalLessonRecord[]>;
  listScheduledBetween(start: Date, end: Date): Promise<readonly PracticalLessonRecord[]>;
  listDetails(query: PracticalLessonListQuery): Promise<PagedResult<PracticalLessonDetailRecord>>;
  /** Insere uma aula nova e devolve o registro persistido (com `id` gerado). */
  save(lesson: PracticalLessonDraft): Promise<PracticalLessonDetailRecord>;
  /** Atualiza em lote e, opcionalmente, grava o histórico na mesma transação (RN-07). */
  saveMany(
    lessons: readonly PracticalLessonRecord[],
    history?: readonly LessonStatusHistoryEntry[],
  ): Promise<void>;
  /** Muda o status de uma aula e grava `lesson_status_history` na mesma transação. */
  updateStatus(id: string, change: LessonStatusChange): Promise<PracticalLessonDetailRecord | null>;
  /**
   * Remarca: marca a aula original como `rescheduled` e cria a nova com
   * `rescheduled_from_id`, gravando histórico das duas na mesma transação.
   */
  reschedule(
    originalId: string,
    lesson: PracticalLessonDraft,
    change: LessonStatusChange,
  ): Promise<PracticalLessonDetailRecord | null>;
}

export interface TheoryClassRepository {
  findById(id: string): Promise<TheoryClassRecord | null>;
  save(theoryClass: TheoryClassRecord): Promise<void>;
}

export interface TheoryExamRepository {
  listByStudent(studentId: string): Promise<readonly TheoryExamRecord[]>;
}

export interface LearningLicenseRepository {
  findActiveByStudent(studentId: string): Promise<LearningLicenseRecord | null>;
}

export interface StudentEvaluationRepository {
  listByStudent(studentId: string): Promise<readonly StudentEvaluationRecord[]>;
}

export * from './admin';
export * from './categories';
export * from './maintenances';
export * from './theory';
export * from './engagement';
export * from './settings';
