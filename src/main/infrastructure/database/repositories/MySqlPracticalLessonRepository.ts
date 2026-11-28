import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { LessonStatus } from '../../../domain/enums';
import { ConflictError } from '../../../domain/errors';
import type { PagedResult } from '../../../domain/repositories/admin';
import type {
  LessonStatusChange,
  LessonStatusHistoryEntry,
  PracticalLessonDetailRecord,
  PracticalLessonDraft,
  PracticalLessonListQuery,
  PracticalLessonRecord,
  PracticalLessonRepository,
} from '../../../domain/repositories';
import { DateRange } from '../../../domain/value-objects';
import { toCategoryCode, toDate, toLessonStatus } from './mapping';

interface LessonRow extends RowDataPacket {
  id: number | string;
  student_id: number | string;
  student_name: string;
  instructor_id: number | string;
  instructor_name: string;
  vehicle_id: number | string;
  vehicle_plate: string;
  category_id: number | string;
  category_code: string;
  start_at: Date | string;
  end_at: Date | string;
  status: string;
  notes: string | null;
  rescheduled_from_id: number | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface IdRow extends RowDataPacket {
  id: number | string;
}

interface StatusRow extends RowDataPacket {
  status: string;
}

interface OverlapRow extends RowDataPacket {
  id: number | string;
  instructor_id: number | string;
  vehicle_id: number | string;
  student_id: number | string;
}

const BASE_SELECT = `
  SELECT pl.id, pl.student_id, s.full_name AS student_name,
         pl.instructor_id, i.full_name AS instructor_name,
         pl.vehicle_id, v.plate AS vehicle_plate,
         pl.category_id, c.code AS category_code,
         pl.start_at, pl.end_at, pl.status, pl.notes, pl.rescheduled_from_id,
         pl.created_at, pl.updated_at
  FROM practical_lessons pl
  INNER JOIN students s ON s.id = pl.student_id
  INNER JOIN instructors i ON i.id = pl.instructor_id
  INNER JOIN vehicles v ON v.id = pl.vehicle_id
  INNER JOIN categories c ON c.id = pl.category_id`;

/** Sobreposição de intervalos: início < fim do outro E fim > início do outro. */
const OVERLAP_SQL = 'pl.start_at < ? AND pl.end_at > ?';

export class MySqlPracticalLessonRepository implements PracticalLessonRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<PracticalLessonRecord | null> {
    return this.findDetailById(id);
  }

  async findDetailById(id: string): Promise<PracticalLessonDetailRecord | null> {
    return this.findDetailOn(this.pool, id);
  }

  listByInstructorAndPeriod(
    instructorId: string,
    period: DateRange,
  ): Promise<readonly PracticalLessonRecord[]> {
    return this.queryRecords(`WHERE pl.instructor_id = ? AND ${OVERLAP_SQL}`, [
      instructorId,
      period.endAt,
      period.startAt,
    ]);
  }

  listByVehicleAndPeriod(
    vehicleId: string,
    period: DateRange,
  ): Promise<readonly PracticalLessonRecord[]> {
    return this.queryRecords(`WHERE pl.vehicle_id = ? AND ${OVERLAP_SQL}`, [
      vehicleId,
      period.endAt,
      period.startAt,
    ]);
  }

  listByStudentAndPeriod(
    studentId: string,
    period: DateRange,
  ): Promise<readonly PracticalLessonRecord[]> {
    return this.queryRecords(`WHERE pl.student_id = ? AND ${OVERLAP_SQL}`, [
      studentId,
      period.endAt,
      period.startAt,
    ]);
  }

  listByPeriod(period: DateRange): Promise<readonly PracticalLessonRecord[]> {
    return this.queryRecords(`WHERE ${OVERLAP_SQL}`, [period.endAt, period.startAt]);
  }

  listByStudent(studentId: string): Promise<readonly PracticalLessonRecord[]> {
    return this.queryRecords('WHERE pl.student_id = ?', [studentId]);
  }

  listScheduledBetween(start: Date, end: Date): Promise<readonly PracticalLessonRecord[]> {
    return this.queryRecords(
      "WHERE pl.status = 'scheduled' AND pl.start_at >= ? AND pl.start_at < ?",
      [start, end],
    );
  }

  async listDetails(
    query: PracticalLessonListQuery,
  ): Promise<PagedResult<PracticalLessonDetailRecord>> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.from !== undefined) {
      where.push('pl.start_at >= ?');
      params.push(query.from);
    }
    if (query.to !== undefined) {
      where.push('pl.start_at <= ?');
      params.push(query.to);
    }
    if (query.instructorId !== undefined) {
      where.push('pl.instructor_id = ?');
      params.push(query.instructorId);
    }
    if (query.vehicleId !== undefined) {
      where.push('pl.vehicle_id = ?');
      params.push(query.vehicleId);
    }
    if (query.studentId !== undefined) {
      where.push('pl.student_id = ?');
      params.push(query.studentId);
    }
    if (query.status !== undefined) {
      where.push('pl.status = ?');
      params.push(query.status);
    }
    if (query.search !== undefined && query.search.length > 0) {
      const like = `%${query.search.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
      where.push('(s.full_name LIKE ? OR i.full_name LIKE ? OR v.plate LIKE ?)');
      params.push(like, like, like);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.pageSize;

    const [countRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM practical_lessons pl
       INNER JOIN students s ON s.id = pl.student_id
       INNER JOIN instructors i ON i.id = pl.instructor_id
       INNER JOIN vehicles v ON v.id = pl.vehicle_id
       ${whereSql}`,
      params,
    );
    const total = Number((countRows[0] as { total?: number })?.total ?? 0);

    const [rows] = await this.pool.query<LessonRow[]>(
      `${BASE_SELECT} ${whereSql} ORDER BY pl.start_at ASC, pl.id ASC LIMIT ? OFFSET ?`,
      [...params, query.pageSize, offset],
    );
    return {
      items: rows.map((row) => this.mapDetail(row)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async save(lesson: PracticalLessonDraft): Promise<PracticalLessonDetailRecord> {
    return this.inTransaction(async (conn) => {
      await this.lockParticipants(conn, lesson);
      await this.assertNoOverlap(conn, lesson);
      const id = await this.insertLesson(conn, lesson);
      await this.insertHistory(conn, {
        lessonId: id,
        from: null,
        to: lesson.status,
        reason: 'Aula agendada.',
        changedAt: new Date(),
      });
      const created = await this.findDetailOn(conn, id);
      if (!created) throw new Error('Aula criada não encontrada.');
      return created;
    });
  }

  async saveMany(
    lessons: readonly PracticalLessonRecord[],
    history: readonly LessonStatusHistoryEntry[] = [],
  ): Promise<void> {
    if (lessons.length === 0 && history.length === 0) return;
    await this.inTransaction(async (conn) => {
      for (const lesson of lessons) {
        await conn.execute<ResultSetHeader>(
          'UPDATE practical_lessons SET status = ?, notes = ? WHERE id = ?',
          [lesson.status, lesson.notes ?? null, lesson.id],
        );
      }
      for (const entry of history) {
        await this.insertHistory(conn, entry);
      }
    });
  }

  async updateStatus(
    id: string,
    change: LessonStatusChange,
  ): Promise<PracticalLessonDetailRecord | null> {
    return this.inTransaction(async (conn) => {
      const current = await this.lockStatus(conn, id);
      if (current === null) return null;
      if (current !== change.from) {
        throw new ConflictError(
          'A aula foi alterada por outra operação. Atualize a tela e tente novamente.',
          {
            code: 'LESSON_STATUS_STALE',
            current,
          },
        );
      }
      await conn.execute<ResultSetHeader>('UPDATE practical_lessons SET status = ? WHERE id = ?', [
        change.to,
        id,
      ]);
      await this.insertHistory(conn, { lessonId: id, ...change });
      return this.findDetailOn(conn, id);
    });
  }

  async reschedule(
    originalId: string,
    lesson: PracticalLessonDraft,
    change: LessonStatusChange,
  ): Promise<PracticalLessonDetailRecord | null> {
    return this.inTransaction(async (conn) => {
      const current = await this.lockStatus(conn, originalId);
      if (current === null) return null;
      if (current !== change.from) {
        throw new ConflictError(
          'A aula foi alterada por outra operação. Atualize a tela e tente novamente.',
          {
            code: 'LESSON_STATUS_STALE',
            current,
          },
        );
      }
      await this.lockParticipants(conn, lesson);
      await this.assertNoOverlap(conn, lesson, originalId);

      await conn.execute<ResultSetHeader>('UPDATE practical_lessons SET status = ? WHERE id = ?', [
        LessonStatus.Rescheduled,
        originalId,
      ]);
      await this.insertHistory(conn, { lessonId: originalId, ...change });

      const newId = await this.insertLesson(conn, { ...lesson, rescheduledFromId: originalId });
      await this.insertHistory(conn, {
        lessonId: newId,
        from: null,
        to: lesson.status,
        reason: change.reason ?? 'Aula remarcada.',
        ...(change.changedByUserId !== undefined
          ? { changedByUserId: change.changedByUserId }
          : {}),
        changedAt: change.changedAt,
      });
      return this.findDetailOn(conn, newId);
    });
  }

  // ---------------------------------------------------------------------------------------------

  private async queryRecords(
    whereSql: string,
    params: unknown[],
  ): Promise<readonly PracticalLessonRecord[]> {
    const [rows] = await this.pool.query<LessonRow[]>(
      `${BASE_SELECT} ${whereSql} ORDER BY pl.start_at ASC, pl.id ASC`,
      params,
    );
    return rows.map((row) => this.mapDetail(row));
  }

  private async findDetailOn(
    executor: Pool | PoolConnection,
    id: string,
  ): Promise<PracticalLessonDetailRecord | null> {
    const [rows] = await executor.query<LessonRow[]>(`${BASE_SELECT} WHERE pl.id = ? LIMIT 1`, [
      id,
    ]);
    return rows[0] ? this.mapDetail(rows[0]) : null;
  }

  private async insertLesson(conn: PoolConnection, lesson: PracticalLessonDraft): Promise<string> {
    const [result] = await conn.execute<ResultSetHeader>(
      `INSERT INTO practical_lessons
         (student_id, instructor_id, vehicle_id, category_id, start_at, end_at, status,
          weather_condition, weather_rain_probability, is_flood_risk, rescheduled_from_id, notes)
       VALUES (?, ?, ?, (SELECT id FROM categories WHERE code = ? LIMIT 1), ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        lesson.studentId,
        lesson.instructorId,
        lesson.vehicleId,
        lesson.category,
        lesson.period.startAt,
        lesson.period.endAt,
        lesson.status,
        lesson.weather?.condition ?? null,
        lesson.weather?.rainProbabilityPercent ?? null,
        lesson.weather?.floodRisk === true ? 1 : 0,
        lesson.rescheduledFromId ?? null,
        lesson.notes ?? null,
      ],
    );
    return String(result.insertId);
  }

  private async insertHistory(
    conn: PoolConnection,
    entry: {
      lessonId: string;
      from: LessonStatus | null;
      to: LessonStatus;
      reason?: string;
      changedByUserId?: string;
      changedAt: Date;
    },
  ): Promise<void> {
    await conn.execute<ResultSetHeader>(
      `INSERT INTO lesson_status_history
         (practical_lesson_id, previous_status, new_status, reason, changed_by_user_id, changed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        entry.lessonId,
        entry.from,
        entry.to,
        entry.reason !== undefined ? entry.reason.slice(0, 255) : null,
        entry.changedByUserId ?? null,
        entry.changedAt,
      ],
    );
  }

  private async lockStatus(conn: PoolConnection, id: string): Promise<LessonStatus | null> {
    const [rows] = await conn.query<StatusRow[]>(
      'SELECT status FROM practical_lessons WHERE id = ? FOR UPDATE',
      [id],
    );
    return rows[0] ? toLessonStatus(rows[0].status) : null;
  }

  /**
   * Bloqueia instrutor, veículo e aluno em ordem fixa (evita deadlock) para que dois
   * agendamentos simultâneos não passem pela checagem de conflito ao mesmo tempo.
   */
  private async lockParticipants(
    conn: PoolConnection,
    lesson: PracticalLessonDraft,
  ): Promise<void> {
    await conn.query<IdRow[]>('SELECT id FROM instructors WHERE id = ? FOR UPDATE', [
      lesson.instructorId,
    ]);
    await conn.query<IdRow[]>('SELECT id FROM vehicles WHERE id = ? FOR UPDATE', [
      lesson.vehicleId,
    ]);
    await conn.query<IdRow[]>('SELECT id FROM students WHERE id = ? FOR UPDATE', [
      lesson.studentId,
    ]);
  }

  private async assertNoOverlap(
    conn: PoolConnection,
    lesson: PracticalLessonDraft,
    ignoreLessonId?: string,
  ): Promise<void> {
    const params: unknown[] = [
      lesson.period.endAt,
      lesson.period.startAt,
      lesson.instructorId,
      lesson.vehicleId,
      lesson.studentId,
    ];
    let ignoreSql = '';
    if (ignoreLessonId !== undefined) {
      ignoreSql = ' AND pl.id <> ?';
      params.push(ignoreLessonId);
    }
    const [rows] = await conn.query<OverlapRow[]>(
      `SELECT pl.id, pl.instructor_id, pl.vehicle_id, pl.student_id
       FROM practical_lessons pl
       WHERE pl.status NOT IN ('cancelled', 'rescheduled')
         AND ${OVERLAP_SQL}
         AND (pl.instructor_id = ? OR pl.vehicle_id = ? OR pl.student_id = ?)${ignoreSql}
       LIMIT 1`,
      params,
    );
    const hit = rows[0];
    if (!hit) return;
    if (String(hit.instructor_id) === lesson.instructorId) {
      throw new ConflictError('Conflito de horário para o instrutor.', {
        code: 'SCHEDULE_CONFLICT_INSTRUCTOR',
        conflicts: [String(hit.id)],
      });
    }
    if (String(hit.vehicle_id) === lesson.vehicleId) {
      throw new ConflictError('Conflito de horário para o veículo.', {
        code: 'SCHEDULE_CONFLICT_VEHICLE',
        conflicts: [String(hit.id)],
      });
    }
    throw new ConflictError('Conflito de horário para o aluno.', {
      code: 'SCHEDULE_CONFLICT_STUDENT',
      conflicts: [String(hit.id)],
    });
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

  private mapDetail(row: LessonRow): PracticalLessonDetailRecord {
    return {
      id: String(row.id),
      studentId: String(row.student_id),
      studentName: row.student_name,
      instructorId: String(row.instructor_id),
      instructorName: row.instructor_name,
      vehicleId: String(row.vehicle_id),
      vehiclePlate: row.vehicle_plate,
      category: toCategoryCode(row.category_code),
      categoryId: String(row.category_id),
      period: new DateRange(toDate(row.start_at), toDate(row.end_at)),
      status: toLessonStatus(row.status),
      ...(row.notes !== null ? { notes: row.notes } : {}),
      ...(row.rescheduled_from_id !== null
        ? { rescheduledFromId: String(row.rescheduled_from_id) }
        : {}),
      createdAt: toDate(row.created_at),
      updatedAt: toDate(row.updated_at),
    };
  }
}
