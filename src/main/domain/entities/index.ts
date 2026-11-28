import { BusinessRuleError, ValidationError } from '../errors';
import {
  type CategoryCode,
  type HabilitationProcessType,
  LearningLicenseStatus,
  LessonStatus,
  MaintenanceStatus,
  type TheoryEnrollmentStatus,
  VehicleStatus,
} from '../enums';
import type { DateRange } from '../value-objects';

export interface StudentProps {
  id: string;
  name: string;
  theoryExamApproved: boolean;
  learningLicenseStatus: LearningLicenseStatus | null;
  habilitationProcessType: HabilitationProcessType;
}

export class Student {
  constructor(readonly props: StudentProps) {
    if (!props.id || !props.name.trim()) {
      throw new ValidationError('Aluno inválido.', { field: 'student' });
    }
  }

  get id(): string {
    return this.props.id;
  }

  get habilitationProcessType(): HabilitationProcessType {
    return this.props.habilitationProcessType;
  }

  hasApprovedTheoryExam(): boolean {
    return this.props.theoryExamApproved;
  }

  hasIssuedLearningLicense(): boolean {
    return this.props.learningLicenseStatus === LearningLicenseStatus.Issued;
  }
}

export interface InstructorProps {
  id: string;
  name: string;
  authorizedCategories: readonly CategoryCode[];
  active?: boolean;
}

export class Instructor {
  readonly authorizedCategories: ReadonlySet<CategoryCode>;
  readonly active: boolean;

  constructor(readonly props: InstructorProps) {
    if (!props.id || !props.name.trim()) {
      throw new ValidationError('Instrutor inválido.', { field: 'instructor' });
    }
    if (!props.authorizedCategories?.length) {
      throw new ValidationError('Instrutor deve ter ao menos uma categoria habilitada.', {
        field: 'authorizedCategories',
      });
    }
    this.authorizedCategories = new Set(props.authorizedCategories);
    this.active = props.active ?? true;
  }

  get id(): string {
    return this.props.id;
  }

  canTeach(category: CategoryCode): boolean {
    return this.active && this.authorizedCategories.has(category);
  }
}

export interface VehicleProps {
  id: string;
  plate: string;
  category: CategoryCode;
  status: VehicleStatus;
}

export class Vehicle {
  constructor(readonly props: VehicleProps) {
    if (!props.id || !props.plate.trim()) {
      throw new ValidationError('Veículo inválido.', { field: 'vehicle' });
    }
  }

  get id(): string {
    return this.props.id;
  }

  get category(): CategoryCode {
    return this.props.category;
  }

  isAvailableForScheduling(): boolean {
    return this.props.status === VehicleStatus.Available;
  }
}

export interface PracticalLessonProps {
  id: string;
  studentId: string;
  instructorId: string;
  vehicleId: string;
  category: CategoryCode;
  period: DateRange;
  status?: LessonStatus;
}

export class PracticalLesson {
  readonly status: LessonStatus;

  constructor(readonly props: PracticalLessonProps) {
    if (!props.id) throw new ValidationError('Aula prática inválida.', { field: 'id' });
    if (!props.studentId) throw new ValidationError('Aluno é obrigatório.', { field: 'studentId' });
    if (!props.instructorId) throw new ValidationError('Instrutor é obrigatório.', { field: 'instructorId' });
    if (!props.vehicleId) throw new ValidationError('Veículo é obrigatório.', { field: 'vehicleId' });
    if (!props.category) throw new ValidationError('Categoria é obrigatória.', { field: 'category' });
    // RN-02: exactly 1 student, 1 instructor, 1 vehicle - enforced by single-valued required fields.
    this.status = props.status ?? LessonStatus.Scheduled;
  }

  get period(): DateRange {
    return this.props.period;
  }

  conflictsWith(other: { period: DateRange; status?: LessonStatus }): boolean {
    const status = other.status ?? LessonStatus.Scheduled;
    if (status === LessonStatus.Cancelled || status === LessonStatus.Rescheduled) return false;
    if (this.status === LessonStatus.Cancelled || this.status === LessonStatus.Rescheduled) return false;
    return this.period.overlaps(other.period);
  }
}

export interface MaintenanceProps {
  id: string;
  vehicleId: string;
  period: DateRange;
  status: MaintenanceStatus;
}

export class Maintenance {
  constructor(readonly props: MaintenanceProps) {
    if (!props.id || !props.vehicleId) {
      throw new ValidationError('Manutenção inválida.', { field: 'maintenance' });
    }
  }

  blocksAvailability(at: Date): boolean {
    if (this.props.status === MaintenanceStatus.Completed || this.props.status === MaintenanceStatus.Cancelled) {
      return false;
    }
    const time = at.getTime();
    return time >= this.props.period.startAt.getTime() && time < this.props.period.endAt.getTime();
  }
}

export interface TheoryClassProps {
  id: string;
  instructorId: string;
  period: DateRange;
  capacity: number;
  enrolledStudentIds?: readonly string[];
}

export class TheoryClass {
  readonly enrolledStudentIds: string[];

  constructor(readonly props: TheoryClassProps) {
    if (!props.id) throw new ValidationError('Turma teórica inválida.', { field: 'id' });
    if (!Number.isInteger(props.capacity) || props.capacity <= 0) {
      throw new ValidationError('Capacidade da turma inválida.', { field: 'capacity' });
    }
    this.enrolledStudentIds = [...(props.enrolledStudentIds ?? [])];
    if (this.enrolledStudentIds.length > props.capacity) {
      throw new BusinessRuleError('Turma teórica excede a capacidade máxima.', {
        capacity: props.capacity,
      });
    }
  }

  get capacity(): number {
    return this.props.capacity;
  }

  hasStudent(studentId: string): boolean {
    return this.enrolledStudentIds.includes(studentId);
  }

  canEnroll(studentId: string): void {
    if (this.hasStudent(studentId)) {
      throw new BusinessRuleError('Aluno já matriculado nesta turma teórica.', { studentId });
    }
    if (this.enrolledStudentIds.length >= this.props.capacity) {
      throw new BusinessRuleError('Turma teórica lotada. Capacidade máxima atingida.', {
        max: this.props.capacity,
      });
    }
  }

  enroll(studentId: string): void {
    this.canEnroll(studentId);
    this.enrolledStudentIds.push(studentId);
  }
}

export interface TheoryEnrollmentProps {
  id: string;
  theoryClassId: string;
  studentId: string;
  status: TheoryEnrollmentStatus;
}
export class TheoryEnrollment {
  constructor(readonly props: TheoryEnrollmentProps) {
    if (!props.id || !props.theoryClassId || !props.studentId) {
      throw new ValidationError('Matrícula teórica inválida.', { field: 'enrollment' });
    }
  }
}
