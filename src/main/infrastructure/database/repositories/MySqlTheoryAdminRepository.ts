import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { LearningLicenseStatus, TheoryEnrollmentStatus } from '../../../domain/enums';
import { BusinessRuleError, ConflictError } from '../../../domain/errors';
import type { PagedResult } from '../../../domain/repositories/admin';
import type {
  CreateLearningLicenseRecord,
  CreateTheoryClassRecord,
  CreateTheoryExamRecord,
  LearningLicenseAdminRecord,
  LearningLicenseListQuery,
  TheoryAdminRepository,
  TheoryClassAdminRecord,
  TheoryClassListQuery,
  TheoryClassStatus,
  TheoryEnrollmentAdminRecord,
  TheoryExamAdminRecord,
  TheoryExamListQuery,
  UpdateLearningLicenseRecord,
  UpdateTheoryClassRecord,
  UpdateTheoryExamRecord,
} from '../../../domain/repositories';
import { toDate } from './mapping';

type Row = RowDataPacket & Record<string, unknown>;

const CLASS_STATUSES: readonly string[] = ['scheduled', 'in_progress', 'completed', 'cancelled'];
const ENROLLMENT_STATUSES = Object.values(TheoryEnrollmentStatus) as string[];
const LICENSE_STATUSES = Object.values(LearningLicenseStatus) as string[];

function oneOf<T extends string>(value: unknown, allowed: readonly string[], label: string): T {
  if (typeof value === 'string' && allowed.includes(value)) return value as T;
  throw new Error(`${label} inesperado no banco: ${String(value)}`);
}

const likeOf = (search: string): string => `%${search.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;

const CLASS_SELECT = `
  SELECT tc.id, tc.instructor_id, i.full_name AS instructor_name, tc.subject, tc.start_at, tc.end_at,
         tc.capacity, tc.status, tc.location, tc.notes, tc.created_at, tc.updated_at,
         (SELECT COUNT(*) FROM theory_enrollments te
            WHERE te.theory_class_id = tc.id AND te.attendance_status <> 'cancelled') AS enrolled_count
  FROM theory_classes tc
  INNER JOIN instructors i ON i.id = tc.instructor_id
  WHERE tc.deleted_at IS NULL`;

const ENROLLMENT_SELECT = `
  SELECT te.id, te.theory_class_id, te.student_id, s.full_name AS student_name,
         te.attendance_status, te.enrolled_at
  FROM theory_enrollments te
  INNER JOIN students s ON s.id = te.student_id`;

const EXAM_SELECT = `
  SELECT e.id, e.student_id, s.full_name AS student_name, e.score, e.questions, e.min_correct, e.attempt,
         e.approved, e.taken_at, e.approved_at, e.source, e.evidence_reference, e.notes
  FROM theory_exams e
  INNER JOIN students s ON s.id = e.student_id`;

const LICENSE_SELECT = `
  SELECT l.id, l.student_id, s.full_name AS student_name, l.category_id, c.code AS category_code,
         l.theory_exam_id, l.license_number, l.status, l.issued_at, l.expires_at, l.notes
  FROM learning_licenses l
  INNER JOIN students s ON s.id = l.student_id
  INNER JOIN categories c ON c.id = l.category_id`;

export class MySqlTheoryAdminRepository implements TheoryAdminRepository {
  constructor(private readonly pool: Pool) {}

  // ------------------------------------------------------------------ turmas

  async listClasses(query: TheoryClassListQuery): Promise<PagedResult<TheoryClassAdminRecord>> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.status !== undefined) {
      where.push('tc.status = ?');
      params.push(query.status);
    }
    if (query.instructorId !== undefined) {
      where.push('tc.instructor_id = ?');
      params.push(query.instructorId);
    }
    if (query.from !== undefined) {
      where.push('tc.start_at >= ?');
      params.push(query.from);
    }
    if (query.to !== undefined) {
      where.push('tc.start_at <= ?');
      params.push(query.to);
    }
    if (query.search) {
      where.push('(tc.subject LIKE ? OR i.full_name LIKE ?)');
      params.push(likeOf(query.search), likeOf(query.search));
    }
    const extra = where.length > 0 ? ` AND ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.pageSize;

    const [countRows] = await this.pool.query<Row[]>(
      `SELECT COUNT(*) AS total FROM theory_classes tc INNER JOIN instructors i ON i.id = tc.instructor_id
       WHERE tc.deleted_at IS NULL${extra}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const [rows] = await this.pool.query<Row[]>(
      `${CLASS_SELECT}${extra} ORDER BY tc.start_at DESC, tc.id DESC LIMIT ? OFFSET ?`,
      [...params, query.pageSize, offset],
    );
    return this.page(
      rows.map((r) => this.mapClass(r)),
      query,
      total,
    );
  }

  async findClassById(id: string): Promise<TheoryClassAdminRecord | null> {
    return this.findClassOn(this.pool, id);
  }

  async createClass(input: CreateTheoryClassRecord): Promise<TheoryClassAdminRecord> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO theory_classes (instructor_id, subject, start_at, end_at, capacity, location, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.instructorId,
        input.subject,
        input.startAt,
        input.endAt,
        input.capacity,
        input.location,
        input.notes,
      ],
    );
    const created = await this.findClassById(String(result.insertId));
    if (!created) throw new Error('Turma criada não encontrada.');
    return created;
  }

  async updateClass(input: UpdateTheoryClassRecord): Promise<TheoryClassAdminRecord | null> {
    const fields: string[] = [];
    const params: unknown[] = [];
    const set = (column: string, value: unknown): void => {
      fields.push(`${column} = ?`);
      params.push(value);
    };
    if (input.instructorId !== undefined) set('instructor_id', input.instructorId);
    if (input.subject !== undefined) set('subject', input.subject);
    if (input.startAt !== undefined) set('start_at', input.startAt);
    if (input.endAt !== undefined) set('end_at', input.endAt);
    if (input.capacity !== undefined) set('capacity', input.capacity);
    if (input.status !== undefined) set('status', input.status);
    if (input.location !== undefined) set('location', input.location);
    if (input.notes !== undefined) set('notes', input.notes);
    if (fields.length > 0) {
      await this.pool.query<ResultSetHeader>(
        `UPDATE theory_classes SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
        [...params, input.id],
      );
    }
    return this.findClassById(input.id);
  }

  // ------------------------------------------------------------------ matrículas

  async listEnrollments(theoryClassId: string): Promise<readonly TheoryEnrollmentAdminRecord[]> {
    const [rows] = await this.pool.query<Row[]>(
      `${ENROLLMENT_SELECT} WHERE te.theory_class_id = ? AND te.attendance_status <> 'cancelled'
       ORDER BY s.full_name ASC`,
      [theoryClassId],
    );
    return rows.map((r) => this.mapEnrollment(r));
  }

  async enroll(
    theoryClassId: string,
    studentId: string,
    maxCapacity: number,
  ): Promise<TheoryEnrollmentAdminRecord> {
    return this.inTransaction(async (conn) => {
      // Trava a turma: duas matrículas simultâneas não podem ocupar a mesma última vaga (RN-09).
      const [locked] = await conn.query<Row[]>(
        'SELECT capacity FROM theory_classes WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
        [theoryClassId],
      );
      if (!locked[0])
        throw new BusinessRuleError('Turma teórica não encontrada.', {
          code: 'THEORY_CLASS_NOT_FOUND',
        });
      const capacity = Math.min(Number(locked[0].capacity), maxCapacity);

      const [existing] = await conn.query<Row[]>(
        'SELECT id, attendance_status FROM theory_enrollments WHERE theory_class_id = ? AND student_id = ? FOR UPDATE',
        [theoryClassId, studentId],
      );
      const current = existing[0];
      if (current && current.attendance_status !== 'cancelled') {
        throw new ConflictError('Aluno já matriculado nesta turma teórica.', {
          code: 'THEORY_ALREADY_ENROLLED',
        });
      }
      const [countRows] = await conn.query<Row[]>(
        `SELECT COUNT(*) AS total FROM theory_enrollments
         WHERE theory_class_id = ? AND attendance_status <> 'cancelled'`,
        [theoryClassId],
      );
      if (Number(countRows[0]?.total ?? 0) >= capacity) {
        throw new BusinessRuleError(
          `Turma teórica lotada. Capacidade máxima de ${capacity} alunos atingida.`,
          {
            code: 'THEORY_CLASS_FULL',
            max: capacity,
          },
        );
      }
      let enrollmentId: string;
      if (current) {
        await conn.execute<ResultSetHeader>(
          "UPDATE theory_enrollments SET attendance_status = 'enrolled', enrolled_at = UTC_TIMESTAMP(3) WHERE id = ?",
          [current.id],
        );
        enrollmentId = String(current.id);
      } else {
        const [result] = await conn.execute<ResultSetHeader>(
          'INSERT INTO theory_enrollments (theory_class_id, student_id) VALUES (?, ?)',
          [theoryClassId, studentId],
        );
        enrollmentId = String(result.insertId);
      }
      const [rows] = await conn.query<Row[]>(`${ENROLLMENT_SELECT} WHERE te.id = ? LIMIT 1`, [
        enrollmentId,
      ]);
      if (!rows[0]) throw new Error('Matrícula criada não encontrada.');
      return this.mapEnrollment(rows[0]);
    });
  }

  async unenroll(theoryClassId: string, studentId: string): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE theory_enrollments SET attendance_status = 'cancelled'
       WHERE theory_class_id = ? AND student_id = ? AND attendance_status <> 'cancelled'`,
      [theoryClassId, studentId],
    );
    return result.affectedRows > 0;
  }

  async countEnrollmentsByStudent(studentId: string): Promise<number> {
    const [rows] = await this.pool.query<Row[]>(
      "SELECT COUNT(*) AS total FROM theory_enrollments WHERE student_id = ? AND attendance_status <> 'cancelled'",
      [studentId],
    );
    return Number(rows[0]?.total ?? 0);
  }

  async setAttendance(
    theoryClassId: string,
    studentId: string,
    status: TheoryEnrollmentStatus,
  ): Promise<TheoryEnrollmentAdminRecord | null> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE theory_enrollments SET attendance_status = ?
       WHERE theory_class_id = ? AND student_id = ? AND attendance_status <> 'cancelled'`,
      [status, theoryClassId, studentId],
    );
    if (result.affectedRows === 0) {
      // affectedRows = 0 também ocorre quando o valor já era o mesmo; confirma se a matrícula existe.
      const [exists] = await this.pool.query<Row[]>(
        `${ENROLLMENT_SELECT} WHERE te.theory_class_id = ? AND te.student_id = ? AND te.attendance_status <> 'cancelled' LIMIT 1`,
        [theoryClassId, studentId],
      );
      return exists[0] ? this.mapEnrollment(exists[0]) : null;
    }
    const [rows] = await this.pool.query<Row[]>(
      `${ENROLLMENT_SELECT} WHERE te.theory_class_id = ? AND te.student_id = ? LIMIT 1`,
      [theoryClassId, studentId],
    );
    return rows[0] ? this.mapEnrollment(rows[0]) : null;
  }

  // ------------------------------------------------------------------ exames

  async listExams(query: TheoryExamListQuery): Promise<PagedResult<TheoryExamAdminRecord>> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.studentId !== undefined) {
      where.push('e.student_id = ?');
      params.push(query.studentId);
    }
    if (query.search) {
      where.push('s.full_name LIKE ?');
      params.push(likeOf(query.search));
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const [countRows] = await this.pool.query<Row[]>(
      `SELECT COUNT(*) AS total FROM theory_exams e INNER JOIN students s ON s.id = e.student_id ${whereSql}`,
      params,
    );
    const [rows] = await this.pool.query<Row[]>(
      `${EXAM_SELECT} ${whereSql} ORDER BY e.taken_at DESC, e.id DESC LIMIT ? OFFSET ?`,
      [...params, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return this.page(
      rows.map((r) => this.mapExam(r)),
      query,
      Number(countRows[0]?.total ?? 0),
    );
  }

  async findExamById(id: string): Promise<TheoryExamAdminRecord | null> {
    const [rows] = await this.pool.query<Row[]>(`${EXAM_SELECT} WHERE e.id = ? LIMIT 1`, [id]);
    return rows[0] ? this.mapExam(rows[0]) : null;
  }

  async countExamAttempts(studentId: string): Promise<number> {
    const [rows] = await this.pool.query<Row[]>(
      'SELECT COUNT(*) AS total FROM theory_exams WHERE student_id = ?',
      [studentId],
    );
    return Number(rows[0]?.total ?? 0);
  }

  async createExam(input: CreateTheoryExamRecord): Promise<TheoryExamAdminRecord> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO theory_exams
         (student_id, score, questions, min_correct, attempt, approved, taken_at, approved_at, source, evidence_reference, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.studentId,
        input.score,
        input.questions,
        input.minCorrect,
        input.attempt,
        input.approved ? 1 : 0,
        input.takenAt,
        input.approved ? input.takenAt : null,
        input.source,
        input.evidenceReference,
        input.notes,
      ],
    );
    const created = await this.findExamById(String(result.insertId));
    if (!created) throw new Error('Exame criado não encontrado.');
    return created;
  }

  async updateExam(input: UpdateTheoryExamRecord): Promise<TheoryExamAdminRecord | null> {
    const fields: string[] = [];
    const params: unknown[] = [];
    if (input.evidenceReference !== undefined) {
      fields.push('evidence_reference = ?');
      params.push(input.evidenceReference);
    }
    if (input.notes !== undefined) {
      fields.push('notes = ?');
      params.push(input.notes);
    }
    if (fields.length > 0) {
      await this.pool.query<ResultSetHeader>(
        `UPDATE theory_exams SET ${fields.join(', ')} WHERE id = ?`,
        [...params, input.id],
      );
    }
    return this.findExamById(input.id);
  }

  async deleteExam(id: string): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      'DELETE FROM theory_exams WHERE id = ?',
      [id],
    );
    return result.affectedRows > 0;
  }

  async examHasLicense(examId: string): Promise<boolean> {
    const [rows] = await this.pool.query<Row[]>(
      'SELECT 1 AS found FROM learning_licenses WHERE theory_exam_id = ? LIMIT 1',
      [examId],
    );
    return rows.length > 0;
  }

  // ------------------------------------------------------------------ licenças

  async listLicenses(
    query: LearningLicenseListQuery,
  ): Promise<PagedResult<LearningLicenseAdminRecord>> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.studentId !== undefined) {
      where.push('l.student_id = ?');
      params.push(query.studentId);
    }
    if (query.status !== undefined) {
      where.push('l.status = ?');
      params.push(query.status);
    }
    if (query.search) {
      where.push('(s.full_name LIKE ? OR l.license_number LIKE ?)');
      params.push(likeOf(query.search), likeOf(query.search));
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const [countRows] = await this.pool.query<Row[]>(
      `SELECT COUNT(*) AS total FROM learning_licenses l INNER JOIN students s ON s.id = l.student_id ${whereSql}`,
      params,
    );
    const [rows] = await this.pool.query<Row[]>(
      `${LICENSE_SELECT} ${whereSql} ORDER BY l.issued_at DESC, l.id DESC LIMIT ? OFFSET ?`,
      [...params, query.pageSize, (query.page - 1) * query.pageSize],
    );
    return this.page(
      rows.map((r) => this.mapLicense(r)),
      query,
      Number(countRows[0]?.total ?? 0),
    );
  }

  async findLicenseById(id: string): Promise<LearningLicenseAdminRecord | null> {
    const [rows] = await this.pool.query<Row[]>(`${LICENSE_SELECT} WHERE l.id = ? LIMIT 1`, [id]);
    return rows[0] ? this.mapLicense(rows[0]) : null;
  }

  async findLatestApprovedExamId(studentId: string): Promise<string | null> {
    const [rows] = await this.pool.query<Row[]>(
      'SELECT id FROM theory_exams WHERE student_id = ? AND approved = 1 ORDER BY taken_at DESC, id DESC LIMIT 1',
      [studentId],
    );
    return rows[0] ? String(rows[0].id) : null;
  }

  async hasActiveLicense(studentId: string, categoryId: string, at: Date): Promise<boolean> {
    const [rows] = await this.pool.query<Row[]>(
      `SELECT 1 AS found FROM learning_licenses
       WHERE student_id = ? AND category_id = ? AND status = 'issued' AND (expires_at IS NULL OR expires_at > ?)
       LIMIT 1`,
      [studentId, categoryId, at],
    );
    return rows.length > 0;
  }

  async createLicense(input: CreateLearningLicenseRecord): Promise<LearningLicenseAdminRecord> {
    try {
      const [result] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO learning_licenses
           (student_id, category_id, theory_exam_id, license_number, status, issued_at, expires_at, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.studentId,
          input.categoryId,
          input.theoryExamId,
          input.licenseNumber,
          input.status,
          input.issuedAt,
          input.expiresAt,
          input.notes,
        ],
      );
      const created = await this.findLicenseById(String(result.insertId));
      if (!created) throw new Error('Licença criada não encontrada.');
      return created;
    } catch (error) {
      if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new ConflictError('Já existe uma licença com este número.', {
          code: 'LICENSE_NUMBER_DUPLICATE',
          field: 'licenseNumber',
        });
      }
      throw error;
    }
  }

  async updateLicense(
    input: UpdateLearningLicenseRecord,
  ): Promise<LearningLicenseAdminRecord | null> {
    const fields: string[] = [];
    const params: unknown[] = [];
    const set = (column: string, value: unknown): void => {
      fields.push(`${column} = ?`);
      params.push(value);
    };
    if (input.licenseNumber !== undefined) set('license_number', input.licenseNumber);
    if (input.status !== undefined) set('status', input.status);
    if (input.expiresAt !== undefined) set('expires_at', input.expiresAt);
    if (input.notes !== undefined) set('notes', input.notes);
    if (fields.length > 0) {
      try {
        await this.pool.query<ResultSetHeader>(
          `UPDATE learning_licenses SET ${fields.join(', ')} WHERE id = ?`,
          [...params, input.id],
        );
      } catch (error) {
        if ((error as { code?: string }).code === 'ER_DUP_ENTRY') {
          throw new ConflictError('Já existe uma licença com este número.', {
            code: 'LICENSE_NUMBER_DUPLICATE',
            field: 'licenseNumber',
          });
        }
        throw error;
      }
    }
    return this.findLicenseById(input.id);
  }

  // ------------------------------------------------------------------ internos

  private async findClassOn(
    executor: Pool | PoolConnection,
    id: string,
  ): Promise<TheoryClassAdminRecord | null> {
    const [rows] = await executor.query<Row[]>(`${CLASS_SELECT} AND tc.id = ? LIMIT 1`, [id]);
    return rows[0] ? this.mapClass(rows[0]) : null;
  }

  private page<T>(
    items: T[],
    query: { page: number; pageSize: number },
    total: number,
  ): PagedResult<T> {
    return {
      items,
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  private async inTransaction<T>(work: (conn: PoolConnection) => Promise<T>): Promise<T> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  private mapClass(r: Row): TheoryClassAdminRecord {
    return {
      id: String(r.id),
      instructorId: String(r.instructor_id),
      instructorName: String(r.instructor_name),
      subject: String(r.subject),
      startAt: toDate(r.start_at as Date | string),
      endAt: toDate(r.end_at as Date | string),
      capacity: Number(r.capacity),
      enrolledCount: Number(r.enrolled_count),
      status: oneOf<TheoryClassStatus>(r.status, CLASS_STATUSES, 'Status de turma'),
      location: (r.location as string | null) ?? null,
      notes: (r.notes as string | null) ?? null,
      createdAt: toDate(r.created_at as Date | string),
      updatedAt: toDate(r.updated_at as Date | string),
    };
  }

  private mapEnrollment(r: Row): TheoryEnrollmentAdminRecord {
    return {
      id: String(r.id),
      theoryClassId: String(r.theory_class_id),
      studentId: String(r.student_id),
      studentName: String(r.student_name),
      attendanceStatus: oneOf<TheoryEnrollmentStatus>(
        r.attendance_status,
        ENROLLMENT_STATUSES,
        'Situação de presença',
      ),
      enrolledAt: toDate(r.enrolled_at as Date | string),
    };
  }

  private mapExam(r: Row): TheoryExamAdminRecord {
    return {
      id: String(r.id),
      studentId: String(r.student_id),
      studentName: String(r.student_name),
      score: Number(r.score),
      questions: Number(r.questions),
      minCorrect: Number(r.min_correct),
      attempt: Number(r.attempt),
      approved: Number(r.approved) === 1,
      takenAt: toDate(r.taken_at as Date | string),
      approvedAt: r.approved_at ? toDate(r.approved_at as Date | string) : null,
      source: String(r.source),
      evidenceReference: (r.evidence_reference as string | null) ?? null,
      notes: (r.notes as string | null) ?? null,
    };
  }

  private mapLicense(r: Row): LearningLicenseAdminRecord {
    return {
      id: String(r.id),
      studentId: String(r.student_id),
      studentName: String(r.student_name),
      categoryId: String(r.category_id),
      categoryCode: String(r.category_code),
      theoryExamId:
        r.theory_exam_id === null || r.theory_exam_id === undefined
          ? null
          : String(r.theory_exam_id),
      licenseNumber: (r.license_number as string | null) ?? null,
      status: oneOf<LearningLicenseStatus>(r.status, LICENSE_STATUSES, 'Status de licença'),
      issuedAt: toDate(r.issued_at as Date | string),
      expiresAt: r.expires_at ? toDate(r.expires_at as Date | string) : null,
      notes: (r.notes as string | null) ?? null,
    };
  }
}
