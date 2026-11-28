import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ConflictError } from '../../../domain/errors';
import type {
  CreateStudentRecord,
  PagedQuery,
  PagedResult,
  StudentAdminRecord,
  StudentAdminRepository,
  StudentStatus,
  UpdateStudentRecord,
} from '../../../domain/repositories/admin';

interface StudentRow extends RowDataPacket {
  id: number | string;
  user_id: number | string | null;
  full_name: string;
  cpf: string;
  birth_date: Date | string | null;
  email: string | null;
  phone: string | null;
  cep: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  desired_category_id: number | string | null;
  status: string;
  notes: string | null;
  deleted_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

const STATUSES: readonly StudentStatus[] = ['active', 'inactive', 'completed', 'cancelled'];

export class MySqlStudentAdminRepository implements StudentAdminRepository {
  constructor(private readonly pool: Pool) {}

  async list(query: PagedQuery): Promise<PagedResult<StudentAdminRecord>> {
    const where: string[] = ['s.deleted_at IS NULL'];
    const params: unknown[] = [];
    if (query.search) {
      where.push('(s.full_name LIKE ? OR s.cpf LIKE ? OR s.email LIKE ?)');
      const term = `%${query.search}%`;
      params.push(term, term, term);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const offset = (query.page - 1) * query.pageSize;

    const [countRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM students s ${whereSql}`,
      params,
    );
    const total = Number((countRows[0] as { total?: number })?.total ?? 0);

    const [rows] = await this.pool.query<StudentRow[]>(
      `SELECT s.id, s.user_id, s.full_name, s.cpf, s.birth_date, s.email, s.phone, s.cep, s.street, s.number,
              s.complement, s.neighborhood, s.city, s.state, s.desired_category_id, s.status, s.notes,
              s.deleted_at, s.created_at, s.updated_at
       FROM students s
       ${whereSql}
       ORDER BY s.created_at DESC, s.id DESC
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

  async findById(id: string): Promise<StudentAdminRecord | null> {
    const [rows] = await this.pool.query<StudentRow[]>(
      `SELECT s.id, s.user_id, s.full_name, s.cpf, s.birth_date, s.email, s.phone, s.cep, s.street, s.number,
              s.complement, s.neighborhood, s.city, s.state, s.desired_category_id, s.status, s.notes,
              s.deleted_at, s.created_at, s.updated_at
       FROM students s
       WHERE s.id = ? AND s.deleted_at IS NULL
       LIMIT 1`,
      [id],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByCpf(cpf: string): Promise<StudentAdminRecord | null> {
    const [rows] = await this.pool.query<StudentRow[]>(
      `SELECT s.id, s.user_id, s.full_name, s.cpf, s.birth_date, s.email, s.phone, s.cep, s.street, s.number,
              s.complement, s.neighborhood, s.city, s.state, s.desired_category_id, s.status, s.notes,
              s.deleted_at, s.created_at, s.updated_at
       FROM students s
       WHERE s.cpf = ? AND s.deleted_at IS NULL
       LIMIT 1`,
      [cpf],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async create(input: CreateStudentRecord): Promise<StudentAdminRecord> {
    try {
      const [result] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO students (
          user_id, full_name, cpf, birth_date, email, phone, cep, street, number, complement,
          neighborhood, city, state, desired_category_id, status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.userId, input.fullName, input.cpf, input.birthDate, input.email, input.phone, input.cep,
          input.street, input.number, input.complement, input.neighborhood, input.city, input.state,
          input.desiredCategoryId, input.status, input.notes,
        ],
      );
      const created = await this.findById(String(result.insertId));
      if (!created) throw new ConflictError('Não foi possível criar o aluno.');
      return created;
    } catch (error) {
      throw this.mapWriteError(error);
    }
  }

  async update(input: UpdateStudentRecord): Promise<StudentAdminRecord | null> {
    const current = await this.findById(input.id);
    if (!current) return null;
    const fields: string[] = [];
    const params: unknown[] = [];
    const set = (col: string, val: unknown) => { fields.push(`${col} = ?`); params.push(val); };

    if (input.userId !== undefined) set('user_id', input.userId);
    if (input.fullName !== undefined) set('full_name', input.fullName);
    if (input.cpf !== undefined) set('cpf', input.cpf);
    if (input.birthDate !== undefined) set('birth_date', input.birthDate);
    if (input.email !== undefined) set('email', input.email);
    if (input.phone !== undefined) set('phone', input.phone);
    if (input.cep !== undefined) set('cep', input.cep);
    if (input.street !== undefined) set('street', input.street);
    if (input.number !== undefined) set('number', input.number);
    if (input.complement !== undefined) set('complement', input.complement);
    if (input.neighborhood !== undefined) set('neighborhood', input.neighborhood);
    if (input.city !== undefined) set('city', input.city);
    if (input.state !== undefined) set('state', input.state);
    if (input.desiredCategoryId !== undefined) set('desired_category_id', input.desiredCategoryId);
    if (input.status !== undefined) set('status', input.status);
    if (input.notes !== undefined) set('notes', input.notes);
    if (fields.length === 0) return current;

    const sql = `UPDATE students SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`;
    try {
      await this.pool.query<ResultSetHeader>(sql, [...params, input.id]);
    } catch (error) {
      throw this.mapWriteError(error);
    }
    return this.findById(input.id);
  }

  async softDelete(id: string): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE students SET deleted_at = CURRENT_TIMESTAMP(3), status = 'inactive'
       WHERE id = ? AND deleted_at IS NULL`,
      [id],
    );
    return result.affectedRows > 0;
  }

  private map(row: StudentRow): StudentAdminRecord {
    const status = STATUSES.includes(row.status as StudentStatus) ? (row.status as StudentStatus) : 'active';
    return {
      id: String(row.id),
      userId: row.user_id === null ? null : String(row.user_id),
      fullName: row.full_name,
      cpf: row.cpf,
      birthDate: row.birth_date ? new Date(row.birth_date) : null,
      email: row.email ?? null,
      phone: row.phone ?? null,
      cep: row.cep ?? null,
      street: row.street ?? null,
      number: row.number ?? null,
      complement: row.complement ?? null,
      neighborhood: row.neighborhood ?? null,
      city: row.city ?? null,
      state: row.state ?? null,
      desiredCategoryId: row.desired_category_id === null ? null : String(row.desired_category_id),
      status,
      notes: row.notes ?? null,
      deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private mapWriteError(error: unknown): unknown {
    const err = error as { code?: string; message?: string };
    if (err.code === 'ER_DUP_ENTRY') {
      const msg = err.message ?? '';
      if (msg.includes('cpf')) return new ConflictError('Já existe um aluno com este CPF.', { field: 'cpf' });
      if (msg.includes('user_id')) return new ConflictError('Este usuário já está vinculado a outro aluno.', { field: 'userId' });
      return new ConflictError('Já existe um registro com este valor.');
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
      return new ConflictError('Referência inválida: verifique usuário ou categoria informada.');
    }
    return error;
  }
}










