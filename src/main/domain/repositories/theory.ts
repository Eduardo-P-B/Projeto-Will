import type { LearningLicenseStatus, TheoryEnrollmentStatus } from '../enums';
import type { PagedQuery, PagedResult } from './admin';

export type TheoryClassStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface TheoryClassAdminRecord {
  readonly id: string;
  readonly instructorId: string;
  readonly instructorName: string;
  readonly subject: string;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly capacity: number;
  /** Matrículas não canceladas (ocupam vaga — RN-09). */
  readonly enrolledCount: number;
  readonly status: TheoryClassStatus;
  readonly location: string | null;
  readonly notes: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface TheoryClassListQuery extends PagedQuery {
  readonly status?: TheoryClassStatus;
  readonly instructorId?: string;
  readonly from?: Date;
  readonly to?: Date;
}

export interface CreateTheoryClassRecord {
  readonly instructorId: string;
  readonly subject: string;
  readonly startAt: Date;
  readonly endAt: Date;
  readonly capacity: number;
  readonly location: string | null;
  readonly notes: string | null;
}

export interface UpdateTheoryClassRecord {
  readonly id: string;
  readonly instructorId?: string;
  readonly subject?: string;
  readonly startAt?: Date;
  readonly endAt?: Date;
  readonly capacity?: number;
  readonly status?: TheoryClassStatus;
  readonly location?: string | null;
  readonly notes?: string | null;
}

export interface TheoryEnrollmentAdminRecord {
  readonly id: string;
  readonly theoryClassId: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly attendanceStatus: TheoryEnrollmentStatus;
  readonly enrolledAt: Date;
}

export interface TheoryExamAdminRecord {
  readonly id: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly score: number;
  readonly questions: number;
  readonly minCorrect: number;
  readonly attempt: number;
  readonly approved: boolean;
  readonly takenAt: Date;
  readonly approvedAt: Date | null;
  readonly source: string;
  readonly evidenceReference: string | null;
  readonly notes: string | null;
}

export interface TheoryExamListQuery extends PagedQuery {
  readonly studentId?: string;
}

export interface CreateTheoryExamRecord {
  readonly studentId: string;
  readonly score: number;
  readonly questions: number;
  readonly minCorrect: number;
  readonly attempt: number;
  readonly approved: boolean;
  readonly takenAt: Date;
  readonly source: string;
  readonly evidenceReference: string | null;
  readonly notes: string | null;
}

export interface UpdateTheoryExamRecord {
  readonly id: string;
  readonly evidenceReference?: string | null;
  readonly notes?: string | null;
}

export interface LearningLicenseAdminRecord {
  readonly id: string;
  readonly studentId: string;
  readonly studentName: string;
  readonly categoryId: string;
  readonly categoryCode: string;
  readonly theoryExamId: string | null;
  readonly licenseNumber: string | null;
  readonly status: LearningLicenseStatus;
  readonly issuedAt: Date;
  readonly expiresAt: Date | null;
  readonly notes: string | null;
}

export interface LearningLicenseListQuery extends PagedQuery {
  readonly studentId?: string;
  readonly status?: LearningLicenseStatus;
}

export interface CreateLearningLicenseRecord {
  readonly studentId: string;
  readonly categoryId: string;
  readonly theoryExamId: string | null;
  readonly licenseNumber: string | null;
  readonly status: LearningLicenseStatus;
  readonly issuedAt: Date;
  readonly expiresAt: Date | null;
  readonly notes: string | null;
}

export interface UpdateLearningLicenseRecord {
  readonly id: string;
  readonly licenseNumber?: string | null;
  readonly status?: LearningLicenseStatus;
  readonly expiresAt?: Date | null;
  readonly notes?: string | null;
}

/** Persistência do módulo teórico: turmas, matrículas, exames e licenças de aprendizagem. */
export interface TheoryAdminRepository {
  listClasses(query: TheoryClassListQuery): Promise<PagedResult<TheoryClassAdminRecord>>;
  findClassById(id: string): Promise<TheoryClassAdminRecord | null>;
  createClass(input: CreateTheoryClassRecord): Promise<TheoryClassAdminRecord>;
  updateClass(input: UpdateTheoryClassRecord): Promise<TheoryClassAdminRecord | null>;

  listEnrollments(theoryClassId: string): Promise<readonly TheoryEnrollmentAdminRecord[]>;
  /**
   * Matricula de forma atômica: bloqueia a turma, confere duplicidade e vagas (RN-09) e grava.
   * Reativa matrícula cancelada. Lança `ConflictError` (duplicada) ou `BusinessRuleError` (lotada).
   */
  enroll(
    theoryClassId: string,
    studentId: string,
    maxCapacity: number,
  ): Promise<TheoryEnrollmentAdminRecord>;
  /** Cancela a matrícula (libera a vaga). `false` se não existir matrícula ativa. */
  unenroll(theoryClassId: string, studentId: string): Promise<boolean>;
  /** Turmas em que o aluno tem matrícula ativa (RN-12). */
  countEnrollmentsByStudent(studentId: string): Promise<number>;
  setAttendance(
    theoryClassId: string,
    studentId: string,
    status: TheoryEnrollmentStatus,
  ): Promise<TheoryEnrollmentAdminRecord | null>;

  listExams(query: TheoryExamListQuery): Promise<PagedResult<TheoryExamAdminRecord>>;
  findExamById(id: string): Promise<TheoryExamAdminRecord | null>;
  countExamAttempts(studentId: string): Promise<number>;
  createExam(input: CreateTheoryExamRecord): Promise<TheoryExamAdminRecord>;
  updateExam(input: UpdateTheoryExamRecord): Promise<TheoryExamAdminRecord | null>;
  deleteExam(id: string): Promise<boolean>;
  examHasLicense(examId: string): Promise<boolean>;

  listLicenses(query: LearningLicenseListQuery): Promise<PagedResult<LearningLicenseAdminRecord>>;
  findLicenseById(id: string): Promise<LearningLicenseAdminRecord | null>;
  findLatestApprovedExamId(studentId: string): Promise<string | null>;
  /** Existe licença `issued` e vigente do aluno na categoria? */
  hasActiveLicense(studentId: string, categoryId: string, at: Date): Promise<boolean>;
  createLicense(input: CreateLearningLicenseRecord): Promise<LearningLicenseAdminRecord>;
  updateLicense(input: UpdateLearningLicenseRecord): Promise<LearningLicenseAdminRecord | null>;
}
