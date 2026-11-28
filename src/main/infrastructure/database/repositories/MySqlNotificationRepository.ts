import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { PagedResult } from '../../../domain/repositories/admin';
import type {
  CreateNotificationRecord,
  NotificationListQuery,
  NotificationRecord,
  NotificationRepository,
  NotificationStatus,
  NotificationType,
} from '../../../domain/repositories';
import { toDate } from './mapping';

type Row = RowDataPacket & Record<string, unknown>;

const TYPES: readonly string[] = ['reminder', 'performance', 'reschedule', 'general'];
const STATUSES: readonly string[] = ['pending', 'sent', 'failed', 'cancelled'];

function oneOf<T extends string>(value: unknown, allowed: readonly string[], label: string): T {
  if (typeof value === 'string' && allowed.includes(value)) return value as T;
  throw new Error(`${label} inesperado no banco: ${String(value)}`);
}

const SELECT = `
  SELECT id, student_id, practical_lesson_id, type, status, subject, message,
         scheduled_for, sent_at, read_at, created_at
  FROM notifications`;

export class MySqlNotificationRepository implements NotificationRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: CreateNotificationRecord): Promise<NotificationRecord> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `INSERT INTO notifications (student_id, practical_lesson_id, type, channel, status, subject, message, scheduled_for)
       VALUES (?, ?, ?, 'in_app', 'pending', ?, ?, ?)`,
      [
        input.studentId,
        input.practicalLessonId ?? null,
        input.type,
        input.subject.slice(0, 160),
        input.message,
        input.scheduledFor ?? null,
      ],
    );
    const [rows] = await this.pool.query<Row[]>(`${SELECT} WHERE id = ? LIMIT 1`, [
      result.insertId,
    ]);
    if (!rows[0]) throw new Error('Notificação criada não encontrada.');
    return this.map(rows[0]);
  }

  async existsForLesson(practicalLessonId: string, type: NotificationType): Promise<boolean> {
    const [rows] = await this.pool.query<Row[]>(
      `SELECT 1 AS found FROM notifications
       WHERE practical_lesson_id = ? AND type = ? AND status <> 'cancelled' LIMIT 1`,
      [practicalLessonId, type],
    );
    return rows.length > 0;
  }

  async deliverDue(now: Date): Promise<number> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE notifications SET status = 'sent', sent_at = ?
       WHERE status = 'pending' AND (scheduled_for IS NULL OR scheduled_for <= ?)`,
      [now, now],
    );
    return result.affectedRows;
  }

  async list(query: NotificationListQuery): Promise<PagedResult<NotificationRecord>> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.studentId !== undefined) {
      where.push('student_id = ?');
      params.push(query.studentId);
    }
    if (query.deliveredOnly === true) where.push("status = 'sent'");
    if (query.unreadOnly === true) where.push('read_at IS NULL');
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const [countRows] = await this.pool.query<Row[]>(
      `SELECT COUNT(*) AS total FROM notifications ${whereSql}`,
      params,
    );
    const total = Number(countRows[0]?.total ?? 0);
    const [rows] = await this.pool.query<Row[]>(
      `${SELECT} ${whereSql} ORDER BY COALESCE(sent_at, created_at) DESC, id DESC LIMIT ? OFFSET ?`,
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

  async markRead(id: string, readAt: Date, studentId?: string): Promise<boolean> {
    const params: unknown[] = [readAt, id];
    let scope = '';
    if (studentId !== undefined) {
      scope = ' AND student_id = ?';
      params.push(studentId);
    }
    await this.pool.execute<ResultSetHeader>(
      `UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ?${scope}`,
      params as never[],
    );
    const [rows] = await this.pool.query<Row[]>(
      `SELECT 1 AS found FROM notifications WHERE id = ?${scope}`,
      studentId !== undefined ? [id, studentId] : [id],
    );
    return rows.length > 0;
  }

  async countUnread(studentId: string): Promise<number> {
    const [rows] = await this.pool.query<Row[]>(
      "SELECT COUNT(*) AS total FROM notifications WHERE student_id = ? AND status = 'sent' AND read_at IS NULL",
      [studentId],
    );
    return Number(rows[0]?.total ?? 0);
  }

  private map(r: Row): NotificationRecord {
    return {
      id: String(r.id),
      studentId: r.student_id === null ? null : String(r.student_id),
      practicalLessonId: r.practical_lesson_id === null ? null : String(r.practical_lesson_id),
      type: oneOf<NotificationType>(r.type, TYPES, 'Tipo de notificação'),
      status: oneOf<NotificationStatus>(r.status, STATUSES, 'Status de notificação'),
      subject: (r.subject as string | null) ?? null,
      message: String(r.message),
      scheduledFor: r.scheduled_for ? toDate(r.scheduled_for as Date | string) : null,
      sentAt: r.sent_at ? toDate(r.sent_at as Date | string) : null,
      readAt: r.read_at ? toDate(r.read_at as Date | string) : null,
      createdAt: toDate(r.created_at as Date | string),
    };
  }
}
