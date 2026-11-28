import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type {
  SettingChange,
  SettingRecord,
  SettingScope,
  SettingsRepository,
  SettingValueType,
} from '../../../domain/repositories';
import { toDate } from './mapping';

type Row = RowDataPacket & Record<string, unknown>;

const SELECT = `
  SELECT id, setting_key, scope, uf, value_type, value_text, description, legal_reference, is_editable_by_ui, updated_at
  FROM settings`;

export class MySqlSettingsRepository implements SettingsRepository {
  constructor(private readonly pool: Pool) {}

  async list(): Promise<readonly SettingRecord[]> {
    const [rows] = await this.pool.query<Row[]>(
      `${SELECT} ORDER BY FIELD(scope, 'federal', 'state', 'client', 'project'), setting_key`,
    );
    return rows.map((r) => this.map(r));
  }

  async findById(id: string): Promise<SettingRecord | null> {
    const [rows] = await this.pool.query<Row[]>(`${SELECT} WHERE id = ? LIMIT 1`, [id]);
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByKey(key: string): Promise<SettingRecord | null> {
    const [rows] = await this.pool.query<Row[]>(
      `${SELECT} WHERE setting_key = ? ORDER BY FIELD(scope, 'state', 'client', 'project', 'federal') LIMIT 1`,
      [key],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async update(change: SettingChange): Promise<SettingRecord | null> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const updated = await this.updateOn(conn, change);
      await conn.commit();
      return updated;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  private async updateOn(
    conn: PoolConnection,
    change: SettingChange,
  ): Promise<SettingRecord | null> {
    const [locked] = await conn.query<Row[]>(
      'SELECT value_text FROM settings WHERE id = ? FOR UPDATE',
      [change.id],
    );
    if (!locked[0]) return null;
    await conn.execute<ResultSetHeader>(
      'UPDATE settings SET value_text = ?, updated_by_user_id = ? WHERE id = ?',
      [change.newValue, change.changedByUserId, change.id],
    );
    await conn.execute<ResultSetHeader>(
      `INSERT INTO setting_history (setting_id, old_value_text, new_value_text, changed_by_user_id, change_reason, changed_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        change.id,
        String(locked[0].value_text),
        change.newValue,
        change.changedByUserId,
        change.reason,
        change.changedAt,
      ],
    );
    const [rows] = await conn.query<Row[]>(`${SELECT} WHERE id = ? LIMIT 1`, [change.id]);
    return rows[0] ? this.map(rows[0]) : null;
  }

  private map(r: Row): SettingRecord {
    return {
      id: String(r.id),
      key: String(r.setting_key),
      scope: r.scope as SettingScope,
      uf: (r.uf as string | null) ?? null,
      valueType: r.value_type as SettingValueType,
      value: String(r.value_text),
      description: (r.description as string | null) ?? null,
      legalReference: (r.legal_reference as string | null) ?? null,
      editable: Number(r.is_editable_by_ui) === 1,
      updatedAt: toDate(r.updated_at as Date | string),
    };
  }
}
