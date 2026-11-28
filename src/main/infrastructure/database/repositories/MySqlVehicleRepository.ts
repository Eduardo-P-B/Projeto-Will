import type { Pool, RowDataPacket } from 'mysql2/promise';
import type { VehicleRecord, VehicleRepository } from '../../../domain/repositories';
import { toCategoryCode, toVehicleStatus } from './mapping';

interface VehicleRow extends RowDataPacket {
  id: number | string;
  plate: string;
  status: string;
  category_code: string;
}

export class MySqlVehicleRepository implements VehicleRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<VehicleRecord | null> {
    const [rows] = await this.pool.query<VehicleRow[]>(
      `SELECT v.id, v.plate, v.status, c.code AS category_code
       FROM vehicles v
       INNER JOIN categories c ON c.id = v.category_id
       WHERE v.id = ? AND v.deleted_at IS NULL
       LIMIT 1`,
      [id],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: String(row.id),
      plate: row.plate,
      category: toCategoryCode(row.category_code),
      status: toVehicleStatus(row.status),
    };
  }
}
