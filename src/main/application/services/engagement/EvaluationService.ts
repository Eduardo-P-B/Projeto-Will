import type { EvaluationDto, Paged, StudentReportViewDto } from '../../../../shared/dto';
import type { RoleCode } from '../../../domain/auth';
import { LessonStatus } from '../../../domain/enums';
import {
  BusinessRuleError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../../domain/errors';
import type {
  EvaluationAdminRecord,
  EvaluationAdminRepository,
  InstructorRepository,
  PerformanceLevel,
  PracticalLessonRepository,
  StudentRepository,
} from '../../../domain/repositories';
import { requireId } from '../../validators/adminValidators';
import {
  parseCreateEvaluationInput,
  parseEvaluationListQuery,
} from '../../validators/engagementValidators';
import type { StudentReportService } from '../index';

export interface EvaluationActor {
  readonly id: string;
  readonly role: RoleCode;
}

/** Faixas da nota (0–10) para o nível de desempenho. */
export function levelFromScore(score: number): PerformanceLevel {
  if (score >= 9) return 'excellent';
  if (score >= 7) return 'good';
  if (score >= 5) return 'regular';
  return 'needs_attention';
}

const toDto = (e: EvaluationAdminRecord): EvaluationDto => ({
  id: e.id,
  studentId: e.studentId,
  studentName: e.studentName,
  practicalLessonId: e.practicalLessonId,
  instructorName: e.instructorName,
  score: e.score,
  performanceLevel: e.performanceLevel,
  strengths: e.strengths,
  weaknesses: e.weaknesses,
  notes: e.notes,
  evaluatedAt: e.evaluatedAt.toISOString(),
});

/** Avaliações de desempenho pós-aula e relatório individual do aluno (RN-12). */
export class EvaluationService {
  constructor(
    private readonly deps: {
      evaluations: EvaluationAdminRepository;
      lessons: PracticalLessonRepository;
      students: StudentRepository;
      instructors: InstructorRepository;
      report: StudentReportService;
      /** Dispara a mensagem por desempenho (RN-11); falha nunca desfaz a avaliação. */
      onEvaluated?: (
        studentId: string,
        lessonId: string,
        level: PerformanceLevel,
        score: number,
      ) => Promise<void>;
    },
    private readonly now: () => Date = () => new Date(),
  ) {}

  async create(actor: EvaluationActor, input: unknown): Promise<EvaluationDto> {
    if (actor.role === 'student')
      throw new ForbiddenError('Alunos não podem registrar avaliações.');
    const parsed = parseCreateEvaluationInput(input);
    const lesson = await this.deps.lessons.findDetailById(parsed.lessonId);
    if (!lesson) throw new NotFoundError('Aula não encontrada.', { id: parsed.lessonId });
    if (actor.role === 'instructor') {
      const instructor = await this.deps.instructors.findByUserId(actor.id);
      if (!instructor || instructor.id !== lesson.instructorId) {
        throw new ForbiddenError('Você só pode avaliar as suas próprias aulas.');
      }
    }
    if (lesson.status !== LessonStatus.Completed) {
      throw new BusinessRuleError('Só é possível avaliar aulas realizadas.', {
        code: 'LESSON_NOT_COMPLETED',
      });
    }
    if (await this.deps.evaluations.existsForLesson(lesson.id)) {
      throw new ConflictError('Esta aula já foi avaliada.', { code: 'EVALUATION_ALREADY_EXISTS' });
    }
    const level = levelFromScore(parsed.score);
    const created = await this.deps.evaluations.create({
      studentId: lesson.studentId,
      practicalLessonId: lesson.id,
      instructorId: lesson.instructorId,
      score: parsed.score,
      performanceLevel: level,
      strengths: parsed.strengths,
      weaknesses: parsed.weaknesses,
      notes: parsed.notes,
      evaluatedAt: this.now(),
    });
    try {
      await this.deps.onEvaluated?.(lesson.studentId, lesson.id, level, parsed.score);
    } catch {
      // Notificação é best-effort.
    }
    return toDto(created);
  }

  async list(actor: EvaluationActor, input: unknown): Promise<Paged<EvaluationDto>> {
    const query = parseEvaluationListQuery(input);
    let scoped = query;
    if (actor.role === 'student') {
      const student = await this.deps.students.findByUserId(actor.id);
      if (!student)
        return { items: [], page: query.page, pageSize: query.pageSize, total: 0, totalPages: 1 };
      scoped = { ...query, studentId: student.id };
    } else if (actor.role === 'instructor') {
      const instructor = await this.deps.instructors.findByUserId(actor.id);
      if (!instructor)
        return { items: [], page: query.page, pageSize: query.pageSize, total: 0, totalPages: 1 };
      scoped = { ...query, instructorId: instructor.id };
    }
    const page = await this.deps.evaluations.list(scoped);
    return { ...page, items: page.items.map(toDto) };
  }

  /** Relatório individual (RN-12): admin escolhe o aluno; aluno só vê o próprio; instrutor não acessa. */
  async studentReport(
    actor: EvaluationActor,
    studentIdValue: unknown,
  ): Promise<StudentReportViewDto> {
    if (actor.role === 'instructor')
      throw new ForbiddenError('Você não tem permissão para ver este relatório.');
    let studentId: string;
    if (actor.role === 'student') {
      const own = await this.deps.students.findByUserId(actor.id);
      if (!own) throw new NotFoundError('Cadastro de aluno não encontrado para este usuário.');
      studentId = own.id;
    } else {
      studentId = requireId(studentIdValue, 'studentId');
    }
    const student = await this.deps.students.findById(studentId);
    if (!student) throw new NotFoundError('Aluno não encontrado.', { studentId });
    const report = await this.deps.report.execute(studentId);
    return { ...report, studentName: student.name, generatedAt: this.now().toISOString() };
  }
}
