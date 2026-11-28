import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { RoleCode } from '../../../domain/auth';
import { ConflictError } from '../../../domain/errors';
import type {
  CreateUserRecord,
  PagedQuery,
  PagedResult,
  UpdateUserRecord,
  UserAdminRecord,
  UserAdminRepository,
} from '../../../domain/repositories/admin';

interface UserRow extends RowDataPacket {
  id: number | string;
  role_id: number | string;
  role_code: string;
  name: string;
  email: string;
  password_hash: string;
  is_active: number | boolean;
  last_login_at: Date | string | null;
  deleted_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

const ROLE_CODES: readonly RoleCode[] = ['admin', 'instructor', 'student'];

export class MySqlUserAdminRepository implements UserAdminRepository {
  constructor(private readonly pool: Pool) {}

  async list(query: PagedQuery): Promise<PagedResult<UserAdminRecord>> {
    const where: string[] = ['u.deleted_at IS NULL'];
    const params: unknown[] = [];
    if (query.search) {
      where.push('(u.name LIKE ? OR u.email LIKE ?)');
      const term = `%${query.search}%`;
      params.push(term, term);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.pageSize;

    const [countRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM users u ${whereSql}`,
      params,
    );
    const total = Number((countRows[0] as { total?: number })?.total ?? 0);

    const [rows] = await this.pool.query<UserRow[]>(
      `SELECT u.id, u.role_id, r.code AS role_code, u.name, u.email, u.password_hash, u.is_active,
              u.last_login_at, u.deleted_at, u.created_at, u.updated_at
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       ${whereSql}
       ORDER BY u.created_at DESC, u.id DESC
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

  async findById(id: string): Promise<UserAdminRecord | null> {
    const [rows] = await this.pool.query<UserRow[]>(
      `SELECT u.id, u.role_id, r.code AS role_code, u.name, u.email, u.password_hash, u.is_active,
              u.last_login_at, u.deleted_at, u.created_at, u.updated_at
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ? AND u.deleted_at IS NULL
       LIMIT 1`,
      [id],
    );
    const row = rows[0];
    return row ? this.map(row) : null;
  }

  async findByEmail(email: string): Promise<UserAdminRecord | null> {
    const [rows] = await this.pool.query<UserRow[]>(
      `SELECT u.id, u.role_id, r.code AS role_code, u.name, u.email, u.password_hash, u.is_active,
              u.last_login_at, u.deleted_at, u.created_at, u.updated_at
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.email = ?
       LIMIT 1`,
      [email],
    );
    const row = rows[0];
    return row ? this.map(row) : null;
  }

  async create(input: CreateUserRecord): Promise<UserAdminRecord> {
    const roleId = await this.resolveRoleId(input.role);
    try {
      const [result] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO users (role_id, name, email, password_hash, is_active)
         VALUES (?, ?, ?, ?, ?)`,
        [roleId, input.name, input.email, input.passwordHash, input.isActive ? 1 : 0],
      );
      const created = await this.findById(String(result.insertId));
      if (!created) throw new ConflictError('Não foi possível criar o usuário.');
      return created;
    } catch (error) {
      throw this.mapWriteError(error, 'email');
    }
  }

  async update(input: UpdateUserRecord): Promise<UserAdminRecord | null> {
    const current = await this.findById(input.id);
    if (!current) return null;
    const fields: string[] = [];
    const params: unknown[] = [];
    if (input.role !== undefined) {
      fields.push('role_id = ?');
      params.push(await this.resolveRoleId(input.role));
    }
    if (input.name !== undefined) { fields.push('name = ?'); params.push(input.name); }
    if (input.email !== undefined) { fields.push('email = ?'); params.push(input.email); }
    if (input.passwordHash !== undefined) { fields.push('password_hash = ?'); params.push(input.passwordHash); }
    if (input.isActive !== undefined) { fields.push('is_active = ?'); params.push(input.isActive ? 1 : 0); }
    if (fields.length === 0) return current;
    const sql = `UPDATE users SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`;
    try {
      await this.pool.query<ResultSetHeader>(sql, [...params, input.id]);
    } catch (error) {
      throw this.mapWriteError(error, 'email');
    }
    return this.findById(input.id);
  }

  async softDelete(id: string): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE users SET deleted_at = CURRENT_TIMESTAMP(3), is_active = 0
       WHERE id = ? AND deleted_at IS NULL`,
      [id],
    );
    return result.affectedRows > 0;
  }

  private async resolveRoleId(code: RoleCode): Promise<number> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT id FROM roles WHERE code = ? LIMIT 1',
      [code],
    );
    const row = rows[0] as { id?: number | string } | undefined;
    if (!row?.id) throw new ConflictError('Perfil inválido.', { field: 'role' });
    return Number(row.id);
  }

  private map(row: UserRow): UserAdminRecord {
    const role = ROLE_CODES.includes(row.role_code as RoleCode) ? (row.role_code as RoleCode) : 'student';
    return {
      id: String(row.id),
      roleId: String(row.role_id),
      role,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      isActive: row.is_active === true || row.is_active === 1,
      lastLoginAt: row.last_login_at ? new Date(row.last_login_at) : null,
      deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private mapWriteError(error: unknown, field: string): unknown {
    const code = (error as { code?: string }).code;
    if (code === 'ER_DUP_ENTRY') {
      return new ConflictError('Já existe um registro com este valor.', { field });
    }
    return error;
  }
}










