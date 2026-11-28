import type { MaintenanceStatus, VehicleStatus } from '../enums';
import type { DateRange } from '../value-objects';
import type { PagedQuery, PagedResult } from './admin';

/** Registro de manutenção no formato de domínio consumido pelas regras (RN-10). */
export interface MaintenanceRecord {
  id: string;
  vehicleId: string;
  period: DateRange;
  status: MaintenanceStatus;
}

/**
 * Porta de leitura usada pelo agendamento de aulas (RN-04/RN-10).
 * Devolve as manutenções abertas do veículo cujo período cobre o instante informado.
 */
export interface MaintenanceRepository {
  listOpenByVehicle(vehicleId: string, at: Date): Promise<readonly MaintenanceRecord[]>;
}

export type MaintenanceTypeCode = 'preventive' | 'corrective' | 'inspection';

export interface MaintenanceAdminRecord {
  readonly id: string;
  readonly vehicleId: string;
  readonly vehiclePlate: string;
  readonly type: MaintenanceTypeCode;
  readonly description: string;
  readonly status: MaintenanceStatus;
  readonly startAt: Date;
  readonly endAt: Date | null;
  /** Decimal já normalizado com 2 casas (nunca float). */
  readonly cost: string | null;
  readonly notes: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface MaintenanceListQuery extends PagedQuery {
  readonly vehicleId?: string;
  readonly status?: MaintenanceStatus;
}

export interface CreateMaintenanceRecord {
  readonly vehicleId: string;
  readonly type: MaintenanceTypeCode;
  readonly description: string;
  readonly startAt: Date;
  readonly endAt: Date | null;
  readonly cost: string | null;
  readonly notes: string | null;
  readonly status: MaintenanceStatus;
}

export interface UpdateMaintenanceRecord {
  readonly id: string;
  readonly type?: MaintenanceTypeCode;
  readonly description?: string;
  readonly startAt?: Date;
  readonly endAt?: Date | null;
  readonly cost?: string | null;
  readonly notes?: string | null;
  readonly status?: MaintenanceStatus;
}

/**
 * Porta administrativa de manutenções.
 *
 * Toda escrita recebe a decisão de disponibilidade do veículo (`vehicleStatus`) já calculada
 * pela camada de aplicação: `null` significa "não alterar o status do veículo". O repositório
 * grava manutenção e status do veículo na mesma transação e nunca sobrescreve `inactive`.
 */
export interface MaintenanceAdminRepository extends MaintenanceRepository {
  list(query: MaintenanceListQuery): Promise<PagedResult<MaintenanceAdminRecord>>;
  findById(id: string): Promise<MaintenanceAdminRecord | null>;
  create(
    input: CreateMaintenanceRecord,
    vehicleStatus: VehicleStatus | null,
  ): Promise<MaintenanceAdminRecord>;
  update(
    input: UpdateMaintenanceRecord,
    vehicleStatus: VehicleStatus | null,
  ): Promise<MaintenanceAdminRecord | null>;
  cancel(id: string, vehicleStatus: VehicleStatus | null): Promise<MaintenanceAdminRecord | null>;
  /** Quantidade de manutenções abertas cobrindo o instante (opcionalmente ignorando um id). */
  countOpenByVehicle(vehicleId: string, at: Date, excludeId?: string): Promise<number>;
  /** Status atual do veículo, ou `null` se não existir (ou estiver excluído). */
  findVehicleStatus(vehicleId: string): Promise<VehicleStatus | null>;
}
