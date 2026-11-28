import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ConflictError } from '../../../domain/errors';
import type {
  CreateInstructorRecord,
  InstructorAdminRecord,
  InstructorAdminRepository,
  PagedQuery,
  PagedResult,
  UpdateInstructorRecord,
} from '../../../domain/repositories/admin';

interface InstructorRow extends RowDataPacket {
  id: number | string;
  user_id: number | string;
  full_name: string;
  cpf: string;
  cnh_number: string;
  cnh_category: string;
  hire_date: Date | string | null;
  phone: string | null;
  is_active: number | boolean;
  deleted_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
  category_ids: string | null;
}

const BASE_SELECT = `
  SELECT i.id, i.user_id, i.full_name, i.cpf, i.cnh_number, i.cnh_category, i.hire_date, i.phone,
         i.is_active, i.deleted_at, i.created_at, i.updated_at,
         GROUP_CONCAT(ic.category_id ORDER BY ic.category_id SEPARATOR ',') AS category_ids
  FROM instructors i
  LEFT JOIN instructor_categories ic ON ic.instructor_id = i.id
`;

export class MySqlInstructorAdminRepository implements InstructorAdminRepository {
  constructor(private readonly pool: Pool) {}

  async list(query: PagedQuery): Promise<PagedResult<InstructorAdminRecord>> {
    const where: string[] = ['i.deleted_at IS NULL'];
    const params: unknown[] = [];
    if (query.search) {
      where.push('(i.full_name LIKE ? OR i.cpf LIKE ? OR i.cnh_number LIKE ?)');
      const term = `%${query.search}%`;
      params.push(term, term, term);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const offset = (query.page - 1) * query.pageSize;

    const [countRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM instructors i ${whereSql}`,
      params,
    );
    const total = Number((countRows[0] as { total?: number })?.total ?? 0);

    const [rows] = await this.pool.query<InstructorRow[]>(
      `${BASE_SELECT}
       ${whereSql}
       GROUP BY i.id
       ORDER BY i.created_at DESC, i.id DESC
       LIMIT ? OFFSET ?`,
      [...params, query.pageSize, offset],
    );

    return {
      items: rows.map((r) => this.map(r)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async findById(id: string): Promise<InstructorAdminRecord | null> {
    const [rows] = await this.pool.query<InstructorRow[]>(
      `${BASE_SELECT}
       WHERE i.id = ? AND i.deleted_at IS NULL
       GROUP BY i.id
       LIMIT 1`,
      [id],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByCpf(cpf: string): Promise<InstructorAdminRecord | null> {
    const [rows] = await this.pool.query<InstructorRow[]>(
      `${BASE_SELECT}
       WHERE i.cpf = ? AND i.deleted_at IS NULL
       GROUP BY i.id
       LIMIT 1`,
      [cpf],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByCnhNumber(cnhNumber: string): Promise<InstructorAdminRecord | null> {
    const [rows] = await this.pool.query<InstructorRow[]>(
      `${BASE_SELECT}
       WHERE i.cnh_number = ? AND i.deleted_at IS NULL
       GROUP BY i.id
       LIMIT 1`,
      [cnhNumber],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async create(input: CreateInstructorRecord): Promise<InstructorAdminRecord> {
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO instructors (user_id, full_name, cpf, cnh_number, cnh_category, hire_date, phone, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.userId, input.fullName, input.cpf, input.cnhNumber, input.cnhCategory,
          input.hireDate, input.phone, input.isActive ? 1 : 0,
        ],
      );
      const id = String(result.insertId);
      await this.replaceCategories(conn, id, input.categoryIds);
      await conn.commit();
      const created = await this.findById(id);
      if (!created) throw new ConflictError('Não foi possível criar o instrutor.');
      return created;
    } catch (error) {
      await conn.rollback();
      throw this.mapWriteError(error);
    } finally {
      conn.release();
    }
  }

  async update(input: UpdateInstructorRecord): Promise<InstructorAdminRecord | null> {
    const current = await this.findById(input.id);
    if (!current) return null;

    const fields: string[] = [];
    const params: unknown[] = [];
    const set = (col: string, val: unknown) => { fields.push(`${col} = ?`); params.push(val); };
    if (input.userId !== undefined) set('user_id', input.userId);
    if (input.fullName !== undefined) set('full_name', input.fullName);
    if (input.cpf !== undefined) set('cpf', input.cpf);
    if (input.cnhNumber !== undefined) set('cnh_number', input.cnhNumber);
    if (input.cnhCategory !== undefined) set('cnh_category', input.cnhCategory);
    if (input.hireDate !== undefined) set('hire_date', input.hireDate);
    if (input.phone !== undefined) set('phone', input.phone);
    if (input.isActive !== undefined) set('is_active', input.isActive ? 1 : 0);

    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      if (fields.length > 0) {
        await conn.query<ResultSetHeader>(
          `UPDATE instructors SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
          [...params, input.id],
        );
      }
      if (input.categoryIds !== undefined) {
        await this.replaceCategories(conn, input.id, input.categoryIds);
      }
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw this.mapWriteError(error);
    } finally {
      conn.release();
    }
    return this.findById(input.id);
  }

  async softDelete(id: string): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE instructors SET deleted_at = CURRENT_TIMESTAMP(3), is_active = 0
       WHERE id = ? AND deleted_at IS NULL`,
      [id],
    );
    return result.affectedRows > 0;
  }

  async findExistingCategoryIds(categoryIds: readonly string[]): Promise<readonly string[]> {
    if (categoryIds.length === 0) return [];
    const placeholders = categoryIds.map(() => '?').join(', ');
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT id FROM categories WHERE id IN (${placeholders})`,
      [...categoryIds],
    );
    return rows.map((r) => String((r as { id: number | string }).id));
  }

  private async replaceCategories(
    conn: PoolConnection,
    instructorId: string,
    categoryIds: readonly string[],
  ): Promise<void> {
    await conn.execute('DELETE FROM instructor_categories WHERE instructor_id = ?', [instructorId]);
    for (const categoryId of categoryIds) {
      await conn.execute(
        'INSERT INTO instructor_categories (instructor_id, category_id) VALUES (?, ?)',
        [instructorId, categoryId],
      );
    }
  }

  private map(row: InstructorRow): InstructorAdminRecord {
    const categoryIds = row.category_ids
      ? String(row.category_ids).split(',').filter(Boolean).map((id) => id.trim())
      : [];
    return {
      id: String(row.id),
      userId: String(row.user_id),
      fullName: row.full_name,
      cpf: row.cpf,
      cnhNumber: row.cnh_number,
      cnhCategory: row.cnh_category,
      hireDate: row.hire_date ? new Date(row.hire_date) : null,
      phone: row.phone ?? null,
      isActive: row.is_active === true || row.is_active === 1,
      categoryIds,
      deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private mapWriteError(error: unknown): unknown {
    const err = error as { code?: string; message?: string };
    if (err.code === 'ER_DUP_ENTRY') {
      const msg = err.message ?? '';
      if (msg.includes('cpf')) return new ConflictError('Já existe um instrutor com este CPF.', { field: 'cpf' });
      if (msg.includes('cnh_number')) return new ConflictError('Já existe um instrutor com esta CNH.', { field: 'cnhNumber' });
      if (msg.includes('user_id')) return new ConflictError('Este usuário já está vinculado a outro instrutor.', { field: 'userId' });
      return new ConflictError('Já existe um registro com este valor.');
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
      const msg = err.message ?? '';
      if (msg.includes('user_id')) return new ConflictError('Usuário informado não existe.', { field: 'userId' });
      if (msg.includes('category_id')) return new ConflictError('Categoria informada não existe.', { field: 'categoryIds' });
      return new ConflictError('Referência inválida.');
    }
    return error;
  }
}
