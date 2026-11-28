import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { PagedResult } from '../../../domain/repositories/admin';
import type {
  CreateEvaluationRecord,
  EvaluationAdminRecord,
  EvaluationAdminRepository,
  EvaluationListQuery,
  PerformanceLevel,
  StudentEvaluationRecord,
  StudentEvaluationRepository,
} from '../../../domain/repositories';
import { toDate } from './mapping';

type Row = RowDataPacket & Record<string, unknown>;

const LEVELS: readonly string[] = ['excellent', 'good', 'regular', 'needs_attention'];

const SELECT = `
  SELECT ev.id, ev.student_id, s.full_name AS student_name, ev.practical_lesson_id,
         ev.instructor_id, i.full_name AS instructor_name, ev.score, ev.performance_level,
         ev.strengths, ev.weaknesses, ev.notes, ev.evaluated_at
  FROM student_evaluations ev
  INNER JOIN students s ON s.id = ev.student_id
  LEFT JOIN instructors i ON i.id = ev.instructor_id`;

/** Avaliações de desempenho: alimentam o relatório individual (RN-12) e as notificações por desempenho. */
export class MySqlEvaluationRepository
  implements EvaluationAdminRepository, StudentEvaluationRepository
{
  constructor(private readonly pool: Pool) {}

  async create(input: CreateEvaluationRecord): Promise<EvaluationAdminRecord> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO student_evaluations
         (student_id, practical_lesson_id, instructor_id, score, performance_level, strengths, weaknesses, notes, evaluated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.studentId,
        input.practicalLessonId,
        input.instructorId,
        input.score,
        input.performanceLevel,
        input.strengths,
        input.weaknesses,
        input.notes,
        input.evaluatedAt,
      ],
    );
    const [rows] = await this.pool.query<Row[]>(`${SELECT} WHERE ev.id = ? LIMIT 1`, [
      result.insertId,
    ]);
    if (!rows[0]) throw new Error('Avaliação criada não encontrada.');
    return this.map(rows[0]);
  }

  async existsForLesson(practicalLessonId: string): Promise<boolean> {
    const [rows] = await this.pool.query<Row[]>(
      'SELECT 1 AS found FROM student_evaluations WHERE practical_lesson_id = ? LIMIT 1',
      [practicalLessonId],
    );
    return rows.length > 0;
  }

  async list(query: EvaluationListQuery): Promise<PagedResult<EvaluationAdminRecord>> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.studentId !== undefined) {
      where.push('ev.student_id = ?');
      params.push(query.studentId);
    }
    if (query.instructorId !== undefined) {
      where.push('ev.instructor_id = ?');
      params.push(query.instructorId);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const [countRows] = await this.pool.query<Row[]>(
      `SELECT COUNT(*) AS total FROM student_evaluations ev ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const [rows] = await this.pool.query<Row[]>(
      `${SELECT} ${whereSql} ORDER BY ev.evaluated_at DESC, ev.id DESC LIMIT ? OFFSET ?`,
      [...params, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return {
      items: rows.map((r) => this.map(r)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async listByStudent(studentId: string): Promise<readonly StudentEvaluationRecord[]> {
    const [rows] = await this.pool.query<Row[]>(
      `${SELECT} WHERE ev.student_id = ? ORDER BY ev.evaluated_at ASC`,
      [studentId],
    );
    return rows.map((r) => {
      const detail = this.map(r);
      return {
        id: detail.id,
        studentId: detail.studentId,
        ...(detail.practicalLessonId !== null
          ? { practicalLessonId: detail.practicalLessonId }
          : {}),
        ...(detail.instructorId !== null ? { instructorId: detail.instructorId } : {}),
        ...(detail.score !== null ? { score: detail.score } : {}),
        ...(this.joinNotes(detail) !== undefined
          ? { notes: this.joinNotes(detail) as string }
          : {}),
        evaluatedAt: detail.evaluatedAt,
      };
    });
  }

  /** Observações do relatório (RN-12) reúnem pontos fortes, a melhorar e comentário livre. */
  private joinNotes(e: EvaluationAdminRecord): string | undefined {
    const parts = [
      e.notes,
      e.strengths ? `Pontos fortes: ${e.strengths}` : null,
      e.weaknesses ? `A melhorar: ${e.weaknesses}` : null,
    ].filter((p): p is string => typeof p === 'string' && p.trim() !== '');
    return parts.length > 0 ? parts.join(' | ') : undefined;
  }

  private map(r: Row): EvaluationAdminRecord {
    const level = r.performance_level;
    return {
      id: String(r.id),
      studentId: String(r.student_id),
      studentName: String(r.student_name),
      practicalLessonId: r.practical_lesson_id === null ? null : String(r.practical_lesson_id),
      instructorId: r.instructor_id === null ? null : String(r.instructor_id),
      instructorName: (r.instructor_name as string | null) ?? null,
      score: r.score === null ? null : Number(r.score),
      performanceLevel:
        typeof level === 'string' && LEVELS.includes(level) ? (level as PerformanceLevel) : null,
      strengths: (r.strengths as string | null) ?? null,
      weaknesses: (r.weaknesses as string | null) ?? null,
      notes: (r.notes as string | null) ?? null,
      evaluatedAt: toDate(r.evaluated_at as Date | string),
    };
  }
}
