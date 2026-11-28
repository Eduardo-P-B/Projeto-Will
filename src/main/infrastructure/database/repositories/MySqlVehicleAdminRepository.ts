import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ConflictError } from '../../../domain/errors';
import type {
  CreateVehicleRecord,
  PagedQuery,
  PagedResult,
  UpdateVehicleRecord,
  VehicleAdminRecord,
  VehicleAdminRepository,
  VehicleStatusCode,
} from '../../../domain/repositories/admin';

interface VehicleRow extends RowDataPacket {
  id: number | string;
  category_id: number | string;
  plate: string;
  brand: string;
  model: string;
  model_year: number;
  color: string | null;
  status: string;
  fipe_code: string | null;
  fipe_value: string | number | null;
  deleted_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

const STATUSES: readonly VehicleStatusCode[] = ['available', 'maintenance', 'inactive'];

export class MySqlVehicleAdminRepository implements VehicleAdminRepository {
  constructor(private readonly pool: Pool) {}

  async list(query: PagedQuery): Promise<PagedResult<VehicleAdminRecord>> {
    const where: string[] = ['v.deleted_at IS NULL'];
    const params: unknown[] = [];
    if (query.search) {
      where.push('(v.plate LIKE ? OR v.brand LIKE ? OR v.model LIKE ?)');
      const term = `%${query.search}%`;
      params.push(term, term, term);
    }
    const whereSql = `WHERE ${where.join(' AND ')}`;
    const offset = (query.page - 1) * query.pageSize;

    const [countRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM vehicles v ${whereSql}`,
      params,
    );
    const total = Number((countRows[0] as { total?: number })?.total ?? 0);

    const [rows] = await this.pool.query<VehicleRow[]>(
      `SELECT v.id, v.category_id, v.plate, v.brand, v.model, v.model_year, v.color, v.status,
              v.fipe_code, v.fipe_value, v.deleted_at, v.created_at, v.updated_at
       FROM vehicles v
       ${whereSql}
       ORDER BY v.created_at DESC, v.id DESC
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

  async findById(id: string): Promise<VehicleAdminRecord | null> {
    const [rows] = await this.pool.query<VehicleRow[]>(
      `SELECT v.id, v.category_id, v.plate, v.brand, v.model, v.model_year, v.color, v.status,
              v.fipe_code, v.fipe_value, v.deleted_at, v.created_at, v.updated_at
       FROM vehicles v
       WHERE v.id = ? AND v.deleted_at IS NULL
       LIMIT 1`,
      [id],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByPlate(plate: string): Promise<VehicleAdminRecord | null> {
    const [rows] = await this.pool.query<VehicleRow[]>(
      `SELECT v.id, v.category_id, v.plate, v.brand, v.model, v.model_year, v.color, v.status,
              v.fipe_code, v.fipe_value, v.deleted_at, v.created_at, v.updated_at
       FROM vehicles v
       WHERE v.plate = ? AND v.deleted_at IS NULL
       LIMIT 1`,
      [plate],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  async create(input: CreateVehicleRecord): Promise<VehicleAdminRecord> {
    try {
      const [result] = await this.pool.execute<ResultSetHeader>(
        `INSERT INTO vehicles (category_id, plate, brand, model, model_year, color, status, fipe_code, fipe_value)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.categoryId, input.plate, input.brand, input.model, input.modelYear,
          input.color, input.status, input.fipeCode, input.fipeValue,
        ],
      );
      const created = await this.findById(String(result.insertId));
      if (!created) throw new ConflictError('Não foi possível criar o veículo.');
      return created;
    } catch (error) {
      throw this.mapWriteError(error);
    }
  }

  async update(input: UpdateVehicleRecord): Promise<VehicleAdminRecord | null> {
    const current = await this.findById(input.id);
    if (!current) return null;
    const fields: string[] = [];
    const params: unknown[] = [];
    const set = (col: string, val: unknown) => { fields.push(`${col} = ?`); params.push(val); };

    if (input.categoryId !== undefined) set('category_id', input.categoryId);
    if (input.plate !== undefined) set('plate', input.plate);
    if (input.brand !== undefined) set('brand', input.brand);
    if (input.model !== undefined) set('model', input.model);
    if (input.modelYear !== undefined) set('model_year', input.modelYear);
    if (input.color !== undefined) set('color', input.color);
    if (input.status !== undefined) set('status', input.status);
    if (input.fipeCode !== undefined) set('fipe_code', input.fipeCode);
    if (input.fipeValue !== undefined) set('fipe_value', input.fipeValue);
    if (fields.length === 0) return current;

    try {
      await this.pool.query<ResultSetHeader>(
        `UPDATE vehicles SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
        [...params, input.id],
      );
    } catch (error) {
      throw this.mapWriteError(error);
    }
    return this.findById(input.id);
  }

  async softDelete(id: string): Promise<boolean> {
    const [result] = await this.pool.execute<ResultSetHeader>(
      `UPDATE vehicles SET deleted_at = CURRENT_TIMESTAMP(3), status = 'inactive'
       WHERE id = ? AND deleted_at IS NULL`,
      [id],
    );
    return result.affectedRows > 0;
  }

  async categoryExists(categoryId: string): Promise<boolean> {
    const [rows] = await this.pool.query<RowDataPacket[]>(
      'SELECT 1 AS ok FROM categories WHERE id = ? LIMIT 1',
      [categoryId],
    );
    return rows.length > 0;
  }

  private map(row: VehicleRow): VehicleAdminRecord {
    const status = STATUSES.includes(row.status as VehicleStatusCode) ? (row.status as VehicleStatusCode) : 'available';
    const fipeValue = row.fipe_value === null || row.fipe_value === undefined
      ? null
      : Number(row.fipe_value).toFixed(2);
    return {
      id: String(row.id),
      categoryId: String(row.category_id),
      plate: row.plate,
      brand: row.brand,
      model: row.model,
      modelYear: Number(row.model_year),
      color: row.color ?? null,
      status,
      fipeCode: row.fipe_code ?? null,
      fipeValue,
      deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private mapWriteError(error: unknown): unknown {
    const err = error as { code?: string; message?: string };
    if (err.code === 'ER_DUP_ENTRY') {
      const msg = err.message ?? '';
      if (msg.includes('plate')) return new ConflictError('Já existe um veículo com esta placa.', { field: 'plate' });
      return new ConflictError('Já existe um registro com este valor.');
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
      return new ConflictError('Categoria informada não existe.', { field: 'categoryId' });
    }
    return error;
  }
}
