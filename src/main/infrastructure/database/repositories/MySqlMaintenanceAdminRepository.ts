import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { MaintenanceStatus, VehicleStatus } from '../../../domain/enums';
import type {
  CreateMaintenanceRecord,
  MaintenanceAdminRecord,
  MaintenanceAdminRepository,
  MaintenanceListQuery,
  MaintenanceRecord,
  MaintenanceTypeCode,
  UpdateMaintenanceRecord,
} from '../../../domain/repositories/maintenances';
import type { PagedResult } from '../../../domain/repositories/admin';
import { DateRange } from '../../../domain/value-objects';

interface MaintenanceRow extends RowDataPacket {
  id: number | string;
  vehicle_id: number | string;
  vehicle_plate: string;
  type: string;
  description: string;
  status: string;
  start_at: Date | string;
  end_at: Date | string | null;
  cost: string | number | null;
  notes: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface MaintenancePeriodRow extends RowDataPacket {
  id: number | string;
  vehicle_id: number | string;
  status: string;
  start_at: Date | string;
  end_at: Date | string | null;
}

interface VehicleStatusRow extends RowDataPacket {
  status: string;
}

const BASE_SELECT = `
  SELECT m.id, m.vehicle_id, v.plate AS vehicle_plate, m.type, m.description, m.status,
         m.start_at, m.end_at, m.cost, m.notes, m.created_at, m.updated_at
  FROM maintenances m
  INNER JOIN vehicles v ON v.id = m.vehicle_id
`;

/** Manutenção aberta = status não terminal e período cobrindo o instante informado. */
const OPEN_PREDICATE =
  "m.status IN ('scheduled', 'in_progress') AND m.start_at <= ? AND (m.end_at IS NULL OR m.end_at > ?)";

const MAINTENANCE_TYPES: readonly MaintenanceTypeCode[] = ['preventive', 'corrective', 'inspection'];

const MAINTENANCE_STATUSES: readonly MaintenanceStatus[] = [
  MaintenanceStatus.Scheduled,
  MaintenanceStatus.InProgress,
  MaintenanceStatus.Completed,
  MaintenanceStatus.Cancelled,
];

const VEHICLE_STATUSES: readonly VehicleStatus[] = [
  VehicleStatus.Available,
  VehicleStatus.Maintenance,
  VehicleStatus.Inactive,
];

/** Fim virtual para manutenção aberta sem `end_at` (mantém o contrato `DateRange`). */
const OPEN_ENDED_PERIOD_END = new Date('9999-12-31T23:59:59.999Z');

export class MySqlMaintenanceAdminRepository implements MaintenanceAdminRepository {
  constructor(private readonly pool: Pool) {}

  async list(query: MaintenanceListQuery): Promise<PagedResult<MaintenanceAdminRecord>> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (query.vehicleId !== undefined) {
      where.push('m.vehicle_id = ?');
      params.push(query.vehicleId);
    }
    if (query.status !== undefined) {
      where.push('m.status = ?');
      params.push(query.status);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const offset = (query.page - 1) * query.pageSize;

    const [countRows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM maintenances m ${whereSql}`,
      params,
    );
    const total = Number((countRows[0] as { total?: number })?.total ?? 0);

    const [rows] = await this.pool.query<MaintenanceRow[]>(
      `${BASE_SELECT}
       ${whereSql}
       ORDER BY m.start_at DESC, m.id DESC
       LIMIT ? OFFSET ?`,
      [...params, query.pageSize, offset],
    );

    return {
      items: rows.map((row) => this.map(row)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async findById(id: string): Promise<MaintenanceAdminRecord | null> {
    return this.findByIdOn(this.pool, id);
  }

  async create(
    input: CreateMaintenanceRecord,
    vehicleStatus: VehicleStatus | null,
  ): Promise<MaintenanceAdminRecord> {
    return this.inTransaction(async (conn) => {
      const [result] = await conn.execute<ResultSetHeader>(
        `INSERT INTO maintenances (vehicle_id, type, description, status, start_at, end_at, cost, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          input.vehicleId,
          input.type,
          input.description,
          input.status,
          input.startAt,
          input.endAt,
          input.cost,
          input.notes,
        ],
      );
      await this.syncVehicleStatus(conn, input.vehicleId, vehicleStatus);
      const created = await this.findByIdOn(conn, String(result.insertId));
      if (!created) throw new Error('Manutenção criada não encontrada.');
      return created;
    });
  }

  async update(
    input: UpdateMaintenanceRecord,
    vehicleStatus: VehicleStatus | null,
  ): Promise<MaintenanceAdminRecord | null> {
    return this.inTransaction(async (conn) => {
      const current = await this.findByIdOn(conn, input.id);
      if (!current) return null;

      const fields: string[] = [];
      const params: unknown[] = [];
      const set = (column: string, value: unknown): void => {
        fields.push(`${column} = ?`);
        params.push(value);
      };

      if (input.type !== undefined) set('type', input.type);
      if (input.description !== undefined) set('description', input.description);
      if (input.startAt !== undefined) set('start_at', input.startAt);
      if (input.endAt !== undefined) set('end_at', input.endAt);
      if (input.cost !== undefined) set('cost', input.cost);
      if (input.notes !== undefined) set('notes', input.notes);
      if (input.status !== undefined) set('status', input.status);

      if (fields.length > 0) {
        await conn.query<ResultSetHeader>(
          `UPDATE maintenances SET ${fields.join(', ')} WHERE id = ?`,
          [...params, input.id],
        );
      }
      await this.syncVehicleStatus(conn, current.vehicleId, vehicleStatus);
      return this.findByIdOn(conn, input.id);
    });
  }

  async cancel(id: string, vehicleStatus: VehicleStatus | null): Promise<MaintenanceAdminRecord | null> {
    return this.inTransaction(async (conn) => {
      const current = await this.findByIdOn(conn, id);
      if (!current) return null;

      await conn.execute<ResultSetHeader>(
        `UPDATE maintenances SET status = 'cancelled' WHERE id = ?`,
        [id],
      );
      await this.syncVehicleStatus(conn, current.vehicleId, vehicleStatus);
      return this.findByIdOn(conn, id);
    });
  }

  async countOpenByVehicle(vehicleId: string, at: Date, excludeId?: string): Promise<number> {
    const params: unknown[] = [vehicleId, at, at];
    let excludeSql = '';
    if (excludeId !== undefined) {
      excludeSql = ' AND m.id <> ?';
      params.push(excludeId);
    }
    const [rows] = await this.pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM maintenances m
       WHERE m.vehicle_id = ? AND ${OPEN_PREDICATE}${excludeSql}`,
      params,
    );
    return Number((rows[0] as { total?: number })?.total ?? 0);
  }

  async findVehicleStatus(vehicleId: string): Promise<VehicleStatus | null> {
    const [rows] = await this.pool.query<VehicleStatusRow[]>(
      `SELECT status FROM vehicles WHERE id = ? AND deleted_at IS NULL LIMIT 1`,
      [vehicleId],
    );
    const row = rows[0];
    if (!row) return null;
    return VEHICLE_STATUSES.includes(row.status as VehicleStatus)
      ? (row.status as VehicleStatus)
      : null;
  }

  async listOpenByVehicle(vehicleId: string, at: Date): Promise<readonly MaintenanceRecord[]> {
    const [rows] = await this.pool.query<MaintenancePeriodRow[]>(
      `SELECT m.id, m.vehicle_id, m.status, m.start_at, m.end_at
       FROM maintenances m
       WHERE m.vehicle_id = ? AND ${OPEN_PREDICATE}
       ORDER BY m.start_at ASC, m.id ASC`,
      [vehicleId, at, at],
    );
    return rows.map((row) => this.toPeriodRecord(row));
  }

  private async findByIdOn(
    executor: Pool | PoolConnection,
    id: string,
  ): Promise<MaintenanceAdminRecord | null> {
    const [rows] = await executor.query<MaintenanceRow[]>(
      `${BASE_SELECT} WHERE m.id = ? LIMIT 1`,
      [id],
    );
    return rows[0] ? this.map(rows[0]) : null;
  }

  /**
   * Atualiza `vehicles.status` dentro da mesma transação da manutenção.
   * `null` = não alterar; veículo inativo nunca é sobrescrito (RN-10).
   */
  private async syncVehicleStatus(
    conn: PoolConnection,
    vehicleId: string,
    vehicleStatus: VehicleStatus | null,
  ): Promise<void> {
    if (vehicleStatus === null) return;
    await conn.execute<ResultSetHeader>(
      `UPDATE vehicles SET status = ?
       WHERE id = ? AND deleted_at IS NULL AND status <> 'inactive'`,
      [vehicleStatus, vehicleId],
    );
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

  private map(row: MaintenanceRow): MaintenanceAdminRecord {
    const type = MAINTENANCE_TYPES.includes(row.type as MaintenanceTypeCode)
      ? (row.type as MaintenanceTypeCode)
      : 'preventive';
    const status = MAINTENANCE_STATUSES.includes(row.status as MaintenanceStatus)
      ? (row.status as MaintenanceStatus)
      : MaintenanceStatus.Scheduled;
    const cost = row.cost === null || row.cost === undefined ? null : Number(row.cost).toFixed(2);
    return {
      id: String(row.id),
      vehicleId: String(row.vehicle_id),
      vehiclePlate: row.vehicle_plate,
      type,
      description: row.description,
      status,
      startAt: new Date(row.start_at),
      endAt: row.end_at ? new Date(row.end_at) : null,
      cost,
      notes: row.notes ?? null,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }

  private toPeriodRecord(row: MaintenancePeriodRow): MaintenanceRecord {
    const startAt = new Date(row.start_at);
    const rawEnd = row.end_at ? new Date(row.end_at) : OPEN_ENDED_PERIOD_END;
    const endAt = rawEnd.getTime() > startAt.getTime()
      ? rawEnd
      : new Date(startAt.getTime() + 1);
    return {
      id: String(row.id),
      vehicleId: String(row.vehicle_id),
      status: MAINTENANCE_STATUSES.includes(row.status as MaintenanceStatus)
        ? (row.status as MaintenanceStatus)
        : MaintenanceStatus.Scheduled,
      period: new DateRange(startAt, endAt),
    };
  }
}
