import type {
  LearningLicenseDto,
  Paged,
  TheoryClassDto,
  TheoryEnrollmentDto,
  TheoryExamDto,
} from '../../../../shared/dto';
import { LearningLicenseStatus } from '../../../domain/enums';
import {
  BusinessRuleError,
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../../domain/errors';
import { ExternalApiError } from '../../../domain/errors';
import type { HolidayGateway } from '../../../domain/gateways';
import { FEDERAL_FLOOR, isFirstHabilitationAB } from '../../../domain/legislation/federalFloor';
import type {
  CategoryAdminRepository,
  InstructorRepository,
  LearningLicenseAdminRecord,
  StudentRepository,
  TheoryAdminRepository,
  TheoryClassAdminRecord,
  TheoryEnrollmentAdminRecord,
  TheoryExamAdminRecord,
} from '../../../domain/repositories';
import { TheoryClassCapacityRule } from '../../../domain/rules';
import { requireId } from '../../validators/adminValidators';
import type { SettingsReader } from '../settings/SettingsService';
import {
  parseAttendanceInput,
  parseClassListQuery,
  parseCreateClassInput,
  parseCreateExamInput,
  parseCreateLicenseInput,
  parseEnrollInput,
  parseExamListQuery,
  parseLicenseListQuery,
  parseUpdateClassInput,
  parseUpdateExamInput,
  parseUpdateLicenseInput,
} from '../../validators/theoryValidators';

export interface TheoryAdminServiceDeps {
  repository: TheoryAdminRepository;
  students: StudentRepository;
  instructors: InstructorRepository;
  categories: CategoryAdminRepository;
  holidays: HolidayGateway;
  /** Opcional: parâmetros do cliente (capacidade). Ausente = piso federal. */
  settings?: SettingsReader;
}

const iso = (d: Date | null): string | null => (d ? d.toISOString() : null);

function toPaged<TIn, TOut>(
  page: {
    items: readonly TIn[];
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  },
  map: (i: TIn) => TOut,
): Paged<TOut> {
  return { ...page, items: page.items.map(map) };
}

export function toTheoryClassDto(
  r: TheoryClassAdminRecord,
  warning?: string | null,
): TheoryClassDto {
  return {
    id: r.id,
    instructorId: r.instructorId,
    instructorName: r.instructorName,
    subject: r.subject,
    startAt: r.startAt.toISOString(),
    endAt: r.endAt.toISOString(),
    capacity: r.capacity,
    enrolledCount: r.enrolledCount,
    status: r.status,
    location: r.location,
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    ...(warning !== undefined ? { warning } : {}),
  };
}

const toEnrollmentDto = (r: TheoryEnrollmentAdminRecord): TheoryEnrollmentDto => ({
  id: r.id,
  theoryClassId: r.theoryClassId,
  studentId: r.studentId,
  studentName: r.studentName,
  attendanceStatus: r.attendanceStatus,
  enrolledAt: r.enrolledAt.toISOString(),
});

const toExamDto = (r: TheoryExamAdminRecord): TheoryExamDto => ({
  id: r.id,
  studentId: r.studentId,
  studentName: r.studentName,
  score: r.score,
  questions: r.questions,
  minCorrect: r.minCorrect,
  attempt: r.attempt,
  approved: r.approved,
  takenAt: r.takenAt.toISOString(),
  approvedAt: iso(r.approvedAt),
  source: r.source,
  evidenceReference: r.evidenceReference,
  notes: r.notes,
});

const toLicenseDto = (r: LearningLicenseAdminRecord): LearningLicenseDto => ({
  id: r.id,
  studentId: r.studentId,
  studentName: r.studentName,
  categoryId: r.categoryId,
  categoryCode: r.categoryCode,
  theoryExamId: r.theoryExamId,
  licenseNumber: r.licenseNumber,
  status: r.status,
  issuedAt: r.issuedAt.toISOString(),
  expiresAt: iso(r.expiresAt),
  notes: r.notes,
});

/** Data civil (`YYYY-MM-DD`) no fuso da autoescola, para comparar com a lista de feriados. */
export function localDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date);
}

/**
 * Casos de uso administrativos do módulo teórico (Etapa 1B): turmas com RN-09,
 * matrículas, exames teóricos (RN-01) e Licença de Aprendizagem (US-36). Só admin.
 */
export class TheoryAdminService {
  private readonly capacityRule = new TheoryClassCapacityRule();

  constructor(
    private readonly deps: TheoryAdminServiceDeps,
    private readonly now: () => Date = () => new Date(),
  ) {}

  // ------------------------------------------------------------------ turmas

  async listClasses(input: unknown): Promise<Paged<TheoryClassDto>> {
    return toPaged(await this.deps.repository.listClasses(parseClassListQuery(input)), (r) =>
      toTheoryClassDto(r),
    );
  }

  async getClass(idValue: unknown): Promise<TheoryClassDto> {
    const id = requireId(idValue, 'id');
    const found = await this.deps.repository.findClassById(id);
    if (!found) throw new NotFoundError('Turma teórica não encontrada.', { id });
    return toTheoryClassDto(found);
  }

  async createClass(input: unknown): Promise<TheoryClassDto> {
    const parsed = parseCreateClassInput(input);
    if (parsed.startAt.getTime() < this.now().getTime()) {
      throw new ValidationError('Não é possível criar uma turma no passado.', { field: 'startAt' });
    }
    const capacity = await this.resolveCapacity(parsed.capacity);
    await this.assertActiveInstructor(parsed.instructorId);
    const warning = await this.checkHoliday(parsed.startAt, parsed.confirmHoliday);
    const created = await this.deps.repository.createClass({
      instructorId: parsed.instructorId,
      subject: parsed.subject,
      startAt: parsed.startAt,
      endAt: parsed.endAt,
      capacity,
      location: parsed.location,
      notes: parsed.notes,
    });
    return toTheoryClassDto(created, warning);
  }

  async updateClass(input: unknown): Promise<TheoryClassDto> {
    const parsed = parseUpdateClassInput(input);
    const current = await this.deps.repository.findClassById(parsed.id);
    if (!current) throw new NotFoundError('Turma teórica não encontrada.', { id: parsed.id });
    if (current.status === 'cancelled' || current.status === 'completed') {
      throw new BusinessRuleError('Turmas concluídas ou canceladas não podem ser editadas.', {
        code: 'THEORY_CLASS_CLOSED',
      });
    }
    const startAt = parsed.startAt ?? current.startAt;
    const endAt = parsed.endAt ?? current.endAt;
    if (endAt.getTime() <= startAt.getTime()) {
      throw new ValidationError('A data/hora final deve ser maior que a inicial.', {
        field: 'endAt',
      });
    }
    if (parsed.capacity !== undefined) {
      const capacity = await this.resolveCapacity(parsed.capacity);
      if (capacity < current.enrolledCount) {
        throw new BusinessRuleError(
          `A capacidade não pode ser menor que as ${current.enrolledCount} matrículas ativas.`,
          { code: 'THEORY_CAPACITY_BELOW_ENROLLED', field: 'capacity' },
        );
      }
    }
    if (parsed.instructorId !== undefined) await this.assertActiveInstructor(parsed.instructorId);
    const warning =
      parsed.startAt !== undefined
        ? await this.checkHoliday(parsed.startAt, parsed.confirmHoliday)
        : null;

    const updated = await this.deps.repository.updateClass({
      id: parsed.id,
      ...(parsed.instructorId !== undefined ? { instructorId: parsed.instructorId } : {}),
      ...(parsed.subject !== undefined ? { subject: parsed.subject } : {}),
      ...(parsed.startAt !== undefined ? { startAt: parsed.startAt } : {}),
      ...(parsed.endAt !== undefined ? { endAt: parsed.endAt } : {}),
      ...(parsed.capacity !== undefined ? { capacity: parsed.capacity } : {}),
      ...(parsed.status !== undefined ? { status: parsed.status } : {}),
      ...(parsed.location !== undefined ? { location: parsed.location } : {}),
      ...(parsed.notes !== undefined ? { notes: parsed.notes } : {}),
    });
    if (!updated) throw new NotFoundError('Turma teórica não encontrada.', { id: parsed.id });
    return toTheoryClassDto(updated, warning);
  }

  /** Exclusão lógica: a turma vira `cancelled` (matrículas e histórico permanecem). Idempotente. */
  async cancelClass(idValue: unknown): Promise<TheoryClassDto> {
    const id = requireId(idValue, 'id');
    const current = await this.deps.repository.findClassById(id);
    if (!current) throw new NotFoundError('Turma teórica não encontrada.', { id });
    if (current.status === 'cancelled') return toTheoryClassDto(current);
    if (current.status === 'completed') {
      throw new BusinessRuleError('Turmas concluídas não podem ser canceladas.', {
        code: 'THEORY_CLASS_CLOSED',
      });
    }
    const updated = await this.deps.repository.updateClass({ id, status: 'cancelled' });
    if (!updated) throw new NotFoundError('Turma teórica não encontrada.', { id });
    return toTheoryClassDto(updated);
  }

  // ------------------------------------------------------------------ matrículas (RN-09)

  async listEnrollments(classIdValue: unknown): Promise<readonly TheoryEnrollmentDto[]> {
    const id = requireId(classIdValue, 'theoryClassId');
    if (!(await this.deps.repository.findClassById(id)))
      throw new NotFoundError('Turma teórica não encontrada.', { id });
    return (await this.deps.repository.listEnrollments(id)).map(toEnrollmentDto);
  }

  async enroll(input: unknown): Promise<TheoryEnrollmentDto> {
    const { theoryClassId, studentId } = parseEnrollInput(input);
    const theoryClass = await this.deps.repository.findClassById(theoryClassId);
    if (!theoryClass)
      throw new NotFoundError('Turma teórica não encontrada.', { id: theoryClassId });
    if (theoryClass.status !== 'scheduled') {
      throw new BusinessRuleError('Só é possível matricular em turmas agendadas.', {
        code: 'THEORY_CLASS_NOT_OPEN',
      });
    }
    if (theoryClass.startAt.getTime() < this.now().getTime()) {
      throw new BusinessRuleError('A turma já começou; matrículas encerradas.', {
        code: 'THEORY_CLASS_STARTED',
      });
    }
    if (!(await this.deps.students.findById(studentId)))
      throw new NotFoundError('Aluno não encontrado.', { studentId });

    const capacity = Math.min(theoryClass.capacity, FEDERAL_FLOOR.theoryClassMaxStudents);
    // RN-09 (checagem rápida); o repositório repete a conferência de forma atômica.
    this.capacityRule.evaluate({ enrolledCount: theoryClass.enrolledCount, capacity });
    return toEnrollmentDto(await this.deps.repository.enroll(theoryClassId, studentId, capacity));
  }

  async unenroll(input: unknown): Promise<void> {
    const { theoryClassId, studentId } = parseEnrollInput(input);
    const removed = await this.deps.repository.unenroll(theoryClassId, studentId);
    if (!removed)
      throw new NotFoundError('Matrícula ativa não encontrada.', { theoryClassId, studentId });
  }

  async setAttendance(input: unknown): Promise<TheoryEnrollmentDto> {
    const { theoryClassId, studentId, status } = parseAttendanceInput(input);
    if (status === 'cancelled') {
      throw new ValidationError('Use "cancelar matrícula" para liberar a vaga.', {
        field: 'attendanceStatus',
      });
    }
    const updated = await this.deps.repository.setAttendance(theoryClassId, studentId, status);
    if (!updated)
      throw new NotFoundError('Matrícula ativa não encontrada.', { theoryClassId, studentId });
    return toEnrollmentDto(updated);
  }

  // ------------------------------------------------------------------ exames (RN-01)

  async listExams(input: unknown): Promise<Paged<TheoryExamDto>> {
    return toPaged(await this.deps.repository.listExams(parseExamListQuery(input)), toExamDto);
  }

  async createExam(input: unknown): Promise<TheoryExamDto> {
    const parsed = parseCreateExamInput(input);
    const questions = parsed.questions ?? FEDERAL_FLOOR.theoryExam.questions;
    const minCorrect = parsed.minCorrect ?? FEDERAL_FLOOR.theoryExam.minCorrect;
    // Piso federal (ADR-009): configurações só podem endurecer, nunca afrouxar.
    if (questions < FEDERAL_FLOOR.theoryExam.questions) {
      throw new ValidationError(
        `O exame deve ter no mínimo ${FEDERAL_FLOOR.theoryExam.questions} questões.`,
        { field: 'questions' },
      );
    }
    if (minCorrect < FEDERAL_FLOOR.theoryExam.minCorrect || minCorrect > questions) {
      throw new ValidationError(
        `O mínimo de acertos deve estar entre ${FEDERAL_FLOOR.theoryExam.minCorrect} e ${questions}.`,
        { field: 'minCorrect' },
      );
    }
    if (parsed.score > questions) {
      throw new ValidationError('Os acertos não podem exceder o total de questões.', {
        field: 'score',
      });
    }
    if (parsed.takenAt.getTime() > this.now().getTime()) {
      throw new ValidationError('A data do exame não pode estar no futuro.', { field: 'takenAt' });
    }
    const student = await this.deps.students.findById(parsed.studentId);
    if (!student) throw new NotFoundError('Aluno não encontrado.', { studentId: parsed.studentId });
    if (student.theoryExamApproved) {
      throw new BusinessRuleError('Aluno já possui aprovação no exame teórico.', {
        code: 'THEORY_EXAM_ALREADY_APPROVED',
      });
    }
    const attempt = (await this.deps.repository.countExamAttempts(parsed.studentId)) + 1;
    const approved = parsed.score >= minCorrect;
    const created = await this.deps.repository.createExam({
      studentId: parsed.studentId,
      score: parsed.score,
      questions,
      minCorrect,
      attempt,
      approved,
      takenAt: parsed.takenAt,
      source: parsed.source,
      evidenceReference: parsed.evidenceReference,
      notes: parsed.notes,
    });
    return toExamDto(created);
  }

  /** Só protocolo e observações são editáveis: nota, acertos e aprovação são evidência legal. */
  async updateExam(input: unknown): Promise<TheoryExamDto> {
    const parsed = parseUpdateExamInput(input);
    const updated = await this.deps.repository.updateExam(parsed);
    if (!updated) throw new NotFoundError('Exame teórico não encontrado.', { id: parsed.id });
    return toExamDto(updated);
  }

  async deleteExam(idValue: unknown): Promise<void> {
    const id = requireId(idValue, 'id');
    if (!(await this.deps.repository.findExamById(id)))
      throw new NotFoundError('Exame teórico não encontrado.', { id });
    if (await this.deps.repository.examHasLicense(id)) {
      throw new ConflictError(
        'Este exame fundamenta uma Licença de Aprendizagem. Cancele a licença antes de excluir.',
        {
          code: 'THEORY_EXAM_IN_USE',
        },
      );
    }
    await this.deps.repository.deleteExam(id);
  }

  // ------------------------------------------------------------------ licenças de aprendizagem

  async listLicenses(input: unknown): Promise<Paged<LearningLicenseDto>> {
    return toPaged(
      await this.deps.repository.listLicenses(parseLicenseListQuery(input)),
      toLicenseDto,
    );
  }

  async createLicense(input: unknown): Promise<LearningLicenseDto> {
    const parsed = parseCreateLicenseInput(input);
    if (parsed.issuedAt.getTime() > this.now().getTime()) {
      throw new ValidationError('A data de expedição não pode estar no futuro.', {
        field: 'issuedAt',
      });
    }
    const student = await this.deps.students.findById(parsed.studentId);
    if (!student) throw new NotFoundError('Aluno não encontrado.', { studentId: parsed.studentId });
    const category = await this.deps.categories.findById(parsed.categoryId);
    if (!category)
      throw new NotFoundError('Categoria não encontrada.', { categoryId: parsed.categoryId });
    if (!category.isActive)
      throw new BusinessRuleError('Categoria inativa.', { code: 'CATEGORY_INACTIVE' });

    // US-36: primeira habilitação (A/B/AB) exige aprovação prévia no exame teórico.
    if (isFirstHabilitationAB(student.habilitationProcessType) && !student.theoryExamApproved) {
      throw new BusinessRuleError('Licença exige aprovação no exame teórico.', {
        code: 'THEORY_EXAM_NOT_APPROVED',
      });
    }
    if (
      await this.deps.repository.hasActiveLicense(parsed.studentId, parsed.categoryId, this.now())
    ) {
      throw new ConflictError(
        'O aluno já possui Licença de Aprendizagem vigente nesta categoria.',
        {
          code: 'LEARNING_LICENSE_ALREADY_ISSUED',
        },
      );
    }
    const created = await this.deps.repository.createLicense({
      studentId: parsed.studentId,
      categoryId: parsed.categoryId,
      theoryExamId: await this.deps.repository.findLatestApprovedExamId(parsed.studentId),
      licenseNumber: parsed.licenseNumber,
      status: LearningLicenseStatus.Issued,
      issuedAt: parsed.issuedAt,
      expiresAt: parsed.expiresAt,
      notes: parsed.notes,
    });
    return toLicenseDto(created);
  }

  async updateLicense(input: unknown): Promise<LearningLicenseDto> {
    const parsed = parseUpdateLicenseInput(input);
    const current = await this.deps.repository.findLicenseById(parsed.id);
    if (!current)
      throw new NotFoundError('Licença de Aprendizagem não encontrada.', { id: parsed.id });
    if (
      parsed.expiresAt !== undefined &&
      parsed.expiresAt !== null &&
      parsed.expiresAt.getTime() < current.issuedAt.getTime()
    ) {
      throw new ValidationError('A validade não pode ser anterior à expedição.', {
        field: 'expiresAt',
      });
    }
    const updated = await this.deps.repository.updateLicense(parsed);
    if (!updated)
      throw new NotFoundError('Licença de Aprendizagem não encontrada.', { id: parsed.id });
    return toLicenseDto(updated);
  }

  /** Exclusão lógica: a licença vira `cancelled` (evidência legal nunca é apagada). Idempotente. */
  async cancelLicense(idValue: unknown): Promise<LearningLicenseDto> {
    const id = requireId(idValue, 'id');
    const current = await this.deps.repository.findLicenseById(id);
    if (!current) throw new NotFoundError('Licença de Aprendizagem não encontrada.', { id });
    if (current.status === LearningLicenseStatus.Cancelled) return toLicenseDto(current);
    const updated = await this.deps.repository.updateLicense({
      id,
      status: LearningLicenseStatus.Cancelled,
    });
    if (!updated) throw new NotFoundError('Licença de Aprendizagem não encontrada.', { id });
    return toLicenseDto(updated);
  }

  // ------------------------------------------------------------------ internos

  /** Limite = parâmetro do cliente, nunca acima do piso de 15 (RN-09; configurações só endurecem). */
  private async resolveCapacity(requested: number | undefined): Promise<number> {
    const federal = FEDERAL_FLOOR.theoryClassMaxStudents;
    const limit = Math.min(
      federal,
      (await this.deps.settings?.getInteger('theory.class.maxStudents', federal)) ?? federal,
    );
    const capacity = requested ?? limit;
    if (capacity > limit) {
      throw new ValidationError(
        `A capacidade máxima de uma turma teórica é ${limit} alunos (RN-09).`,
        { field: 'capacity' },
      );
    }
    return capacity;
  }

  private async assertActiveInstructor(instructorId: string): Promise<void> {
    const instructor = await this.deps.instructors.findById(instructorId);
    if (!instructor) throw new NotFoundError('Instrutor não encontrado.', { instructorId });
    if (!instructor.active)
      throw new BusinessRuleError('Instrutor inativo não pode ministrar turmas.', {
        code: 'INSTRUCTOR_INACTIVE',
      });
  }

  /**
   * API 4/4: bloqueia (com confirmação) turma em feriado nacional. Se o calendário estiver
   * fora do ar, segue com aviso — o fluxo nunca quebra por falha externa (ADR-005).
   */
  private async checkHoliday(startAt: Date, confirmed: boolean): Promise<string | null> {
    const dateKey = localDateKey(startAt);
    try {
      const holidays = await this.deps.holidays.getHolidays(Number(dateKey.slice(0, 4)));
      const holiday = holidays.find((h) => h.date === dateKey);
      if (holiday && !confirmed) {
        throw new BusinessRuleError(
          `A data cai em feriado nacional (${holiday.name}). Confirme para criar a turma mesmo assim.`,
          { code: 'THEORY_CLASS_ON_HOLIDAY', holiday: holiday.name },
        );
      }
      return holiday ? `A turma foi criada em feriado nacional (${holiday.name}).` : null;
    } catch (error) {
      if (error instanceof ExternalApiError) {
        return 'Calendário de feriados indisponível: a data não foi verificada.';
      }
      throw error;
    }
  }
}
