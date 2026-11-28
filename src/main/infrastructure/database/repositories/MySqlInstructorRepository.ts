import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { InstructorRecord, InstructorRepository } from '../../../domain/repositories';
import { toCategoryCode } from './mapping';

interface InstructorRow extends RowDataPacket {
  id: number | string;
  full_name: string;
  is_active: number;
  category_codes: string | null;
}

/** Instrutor + categorias que está habilitado a ensinar (RN-03). Somente categorias ativas. */
const SELECT = `
  SELECT i.id, i.full_name, i.is_active,
         GROUP_CONCAT(c.code ORDER BY c.code SEPARATOR ',') AS category_codes
  FROM instructors i
  LEFT JOIN instructor_categories ic ON ic.instructor_id = i.id
  LEFT JOIN categories c ON c.id = ic.category_id AND c.is_active = 1
  WHERE i.deleted_at IS NULL`;

export class MySqlInstructorRepository implements InstructorRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<InstructorRecord | null> {
    const [rows] = await this.pool.query<InstructorRow[]>(
      `${SELECT} AND i.id = ? GROUP BY i.id LIMIT 1`,
      [id],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<InstructorRecord | null> {
    const [rows] = await this.pool.query<InstructorRow[]>(
      `${SELECT} AND i.user_id = ? GROUP BY i.id LIMIT 1`,
      [userId],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  private map(row: InstructorRow): InstructorRecord {
    const codes = row.category_codes
      ? row.category_codes.split(',').filter((c) => c.length > 0)
      : [];
    return {
      id: String(row.id),
      name: row.full_name,
      authorizedCategories: codes.map((c) => toCategoryCode(c)),
      active: Number(row.is_active) === 1,
    };
  }
}
