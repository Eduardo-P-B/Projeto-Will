import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ConflictError } from '../../../domain/errors';
import type {
  CategoryAdminRecord,
  CategoryAdminRepository,
  CreateCategoryRecord,
  UpdateCategoryRecord,
} from '../../../domain/repositories/categories';

interface CategoryRow extends RowDataPacket {
  id: number | string;
  code: string;
  name: string;
  description: string | null;
  is_active: number | boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

const SELECT_COLUMNS = 'id, code, name, description, is_active, created_at, updated_at';

export class MySqlCategoryAdminRepository implements CategoryAdminRepository {
  constructor(private readonly pool: Pool) {}

  async list(): Promise<readonly CategoryAdminRecord[]> {
    const [rows] = await this.pool.query<CategoryRow[]>(
      `SELECT ${SELECT_COLUMNS} FROM categories ORDER BY code ASC, id ASC`,
    );
    return rows.map((row) => this.map(row));
  }

  async findById(id: string): Promise<CategoryAdminRecord | null> {
    const [rows] = await this.pool.query<CategoryRow[]>(
      `SELECT ${SELECT_COLUMNS} FROM categories WHERE id = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByCode(code: string): Promise<CategoryAdminRecord | null> {
    const [rows] = await this.pool.query<CategoryRow[]>(
      `SELECT ${SELECT_COLUMNS} FROM categories WHERE code = ? LIMIT 1`,
      [code],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async create(input: CreateCategoryRecord): Promise<CategoryAdminRecord> {
    try {
      const [result] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO categories (code, name, description, is_active) VALUES (?, ?, ?, ?)`,
        [input.code, input.name, input.description, input.isActive ? 1 : 0],
      );
      const created = await this.findById(String(result.insertId));
      if (!created) throw new ConflictError('Não foi possível criar a categoria.');
      return created;
    } catch (error) {
      throw this.mapWriteError(error);
    }
  }

  async update(input: UpdateCategoryRecord): Promise<CategoryAdminRecord | null> {
    const current = await this.findById(input.id);
    if (!current) return null;

    const fields: string[] = [];
    const params: unknown[] = [];
    if (input.name !== undefined) {
      fields.push('name = ?');
      params.push(input.name);
    }
    if (input.description !== undefined) {
      fields.push('description = ?');
      params.push(input.description);
    }
    if (input.isActive !== undefined) {
      fields.push('is_active = ?');
      params.push(input.isActive ? 1 : 0);
    }
    if (fields.length === 0) return current;

    try {
      await this.pool.query<ResultSetHeader>(
        `UPDATE categories SET ${fields.join(', ')} WHERE id = ?`,
        [...params, input.id],
      );
    } catch (error) {
      throw this.mapWriteError(error);
    }
    return this.findById(input.id);
  }

  async deactivate(id: string): Promise<CategoryAdminRecord | null> {
    await this.pool.execute<ResultSetHeader>(
      'UPDATE categories SET is_active = 0 WHERE id = ?',
      [id],
    );
    return this.findById(id);
  }

  private map(row: CategoryRow): CategoryAdminRecord {
    return {
      id: String(row.id),
      code: row.code,
      name: row.name,
      description: row.description ?? null,
      isActive: Boolean(Number(row.is_active)),
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private mapWriteError(error: unknown): unknown {
    const err = error as { code?: string };
    if (err.code === 'ER_DUP_ENTRY') {
      return new ConflictError('Já existe uma categoria com este código.', { field: 'code' });
    }
    return error;
  }
}
