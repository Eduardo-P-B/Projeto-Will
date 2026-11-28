import { BusinessRuleError, NotFoundError, ValidationError } from '../../../domain/errors';
import { MaintenanceStatus, VehicleStatus } from '../../../domain/enums';
import type { PagedResult } from '../../../domain/repositories/admin';
import type {
  CreateMaintenanceRecord,
  MaintenanceAdminRecord,
  MaintenanceAdminRepository,
  MaintenanceRecord,
  MaintenanceTypeCode,
  UpdateMaintenanceRecord,
} from '../../../domain/repositories/maintenances';
import type {
  MaintenanceCreateInputDto,
  MaintenanceDto,
  MaintenanceListQueryDto,
  MaintenanceStatusDto,
  MaintenanceUpdateInputDto,
} from '../../../../shared/dto';
import { optionalString, requireId, requireString } from '../../validators/adminValidators';
import {
  optionalCost,
  optionalDateTime,
  optionalMaintenanceStatus,
  optionalMaintenanceType,
  parseMaintenanceListQuery,
  requireDateTime,
  requireMaintenanceType,
} from '../../validators/maintenanceValidators';
import { MaintenanceAvailabilityPolicy, type MaintenanceWindow } from './MaintenanceAvailabilityPolicy';

const STATUS_LABELS: Record<MaintenanceStatus, string> = {
  [MaintenanceStatus.Scheduled]: 'agendada',
  [MaintenanceStatus.InProgress]: 'em andamento',
  [MaintenanceStatus.Completed]: 'concluída',
  [MaintenanceStatus.Cancelled]: 'cancelada',
};

/**
 * Transições permitidas. Estado terminal (concluída/cancelada) só permanece nele:
 * não é possível "voltar" para um estado anterior.
 */
const ALLOWED_TRANSITIONS: Record<MaintenanceStatus, readonly MaintenanceStatus[]> = {
  [MaintenanceStatus.Scheduled]: [
    MaintenanceStatus.Scheduled,
    MaintenanceStatus.InProgress,
    MaintenanceStatus.Completed,
    MaintenanceStatus.Cancelled,
  ],
  [MaintenanceStatus.InProgress]: [
    MaintenanceStatus.InProgress,
    MaintenanceStatus.Completed,
    MaintenanceStatus.Cancelled,
  ],
  [MaintenanceStatus.Completed]: [MaintenanceStatus.Completed],
  [MaintenanceStatus.Cancelled]: [MaintenanceStatus.Cancelled],
};

/**
 * CRUD administrativo de manutenções com RN-10.
 *
 * A sincronização de `vehicles.status` é decidida aqui (aplicação) e gravada pelo
 * repositório na mesma transação da escrita da manutenção. A disponibilidade para
 * agendamento é sempre calculada por período (`listOpenByVehicle`), não pela coluna `status`.
 */
export class MaintenanceAdminService {
  private readonly policy = new MaintenanceAvailabilityPolicy();

  constructor(
    private readonly maintenances: MaintenanceAdminRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(input: MaintenanceListQueryDto | undefined): Promise<PagedResult<MaintenanceDto>> {
    const query = parseMaintenanceListQuery(input);
    const result = await this.maintenances.list(query);
    return { ...result, items: result.items.map(toMaintenanceDto) };
  }

  async getById(id: unknown): Promise<MaintenanceDto> {
    const maintenanceId = requireId(id);
    const record = await this.maintenances.findById(maintenanceId);
    if (!record) throw new NotFoundError('Manutenção não encontrada.', { id: maintenanceId });
    return toMaintenanceDto(record);
  }

  async create(input: MaintenanceCreateInputDto): Promise<MaintenanceDto> {
    const vehicleId = requireId(input?.vehicleId, 'vehicleId');
    const type = requireMaintenanceType(input?.type);
    const description = requireString(input?.description, 'description', 1000);
    const startAt = requireDateTime(input?.startAt, 'startAt');
    const endAt = optionalDateTime(input?.endAt, 'endAt') ?? null;
    assertPeriod(startAt, endAt);
    const cost = optionalCost(input?.cost) ?? null;
    const notes = optionalString(input?.notes, 'notes', 2000) ?? null;

    const currentVehicleStatus = await this.maintenances.findVehicleStatus(vehicleId);
    if (currentVehicleStatus === null) {
      throw new NotFoundError('Veículo não encontrado.', { vehicleId });
    }
    if (currentVehicleStatus === VehicleStatus.Inactive) {
      throw new BusinessRuleError('Veículo inativo não pode receber manutenção.', { vehicleId });
    }

    const instant = this.now();
    const openOtherCount = await this.maintenances.countOpenByVehicle(vehicleId, instant);
    const draft: MaintenanceWindow = { status: MaintenanceStatus.Scheduled, startAt, endAt };
    const vehicleStatus = this.policy.resolveVehicleStatus({
      currentVehicleStatus,
      subjectOpenAt: this.policy.isOpenAt(draft, instant),
      wasOpenAt: false,
      openOtherCount,
    });

    const record: CreateMaintenanceRecord = {
      vehicleId,
      type,
      description,
      startAt,
      endAt,
      cost,
      notes,
      status: MaintenanceStatus.Scheduled,
    };
    const created = await this.maintenances.create(record, vehicleStatus);
    return toMaintenanceDto(created);
  }

  async update(input: MaintenanceUpdateInputDto): Promise<MaintenanceDto> {
    const id = requireId(input?.id);
    const current = await this.maintenances.findById(id);
    if (!current) throw new NotFoundError('Manutenção não encontrada.', { id });

    const type: MaintenanceTypeCode | undefined = optionalMaintenanceType(input?.type);
    const description =
      input?.description !== undefined
        ? requireString(input.description, 'description', 1000)
        : undefined;
    const startAt = input?.startAt !== undefined ? requireDateTime(input.startAt, 'startAt') : undefined;
    const endAt = optionalDateTime(input?.endAt, 'endAt');
    const cost = optionalCost(input?.cost);
    const notes = optionalString(input?.notes, 'notes', 2000);
    const status = optionalMaintenanceStatus(input?.status);

    if (
      type === undefined &&
      description === undefined &&
      startAt === undefined &&
      endAt === undefined &&
      cost === undefined &&
      notes === undefined &&
      status === undefined
    ) {
      throw new ValidationError('Informe ao menos um campo para atualizar.');
    }

    const effectiveStartAt = startAt ?? current.startAt;
    const effectiveEndAt = endAt !== undefined ? endAt : current.endAt;
    assertPeriod(effectiveStartAt, effectiveEndAt);
    if (status !== undefined) assertTransition(current.status, status);

    const instant = this.now();
    const openOtherCount = await this.maintenances.countOpenByVehicle(current.vehicleId, instant, id);
    const currentVehicleStatus = await this.maintenances.findVehicleStatus(current.vehicleId);
    const next: MaintenanceWindow = {
      status: status ?? current.status,
      startAt: effectiveStartAt,
      endAt: effectiveEndAt,
    };
    const vehicleStatus = this.policy.resolveVehicleStatus({
      currentVehicleStatus,
      subjectOpenAt: this.policy.isOpenAt(next, instant),
      wasOpenAt: this.policy.isOpenAt(current, instant),
      openOtherCount,
    });

    const patch: UpdateMaintenanceRecord = {
      id,
      ...(type !== undefined ? { type } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(startAt !== undefined ? { startAt } : {}),
      ...(endAt !== undefined ? { endAt } : {}),
      ...(cost !== undefined ? { cost } : {}),
      ...(notes !== undefined ? { notes } : {}),
      ...(status !== undefined ? { status } : {}),
    };
    const updated = await this.maintenances.update(patch, vehicleStatus);
    if (!updated) throw new NotFoundError('Manutenção não encontrada.', { id });
    return toMaintenanceDto(updated);
  }

  /** Cancelamento é a exclusão lógica da manutenção. Idempotente. */
  async cancel(id: unknown): Promise<MaintenanceDto> {
    const maintenanceId = requireId(id);
    const current = await this.maintenances.findById(maintenanceId);
    if (!current) throw new NotFoundError('Manutenção não encontrada.', { id: maintenanceId });
    if (current.status === MaintenanceStatus.Cancelled) return toMaintenanceDto(current);
    assertTransition(current.status, MaintenanceStatus.Cancelled);

    const instant = this.now();
    const openOtherCount = await this.maintenances.countOpenByVehicle(
      current.vehicleId,
      instant,
      maintenanceId,
    );
    const currentVehicleStatus = await this.maintenances.findVehicleStatus(current.vehicleId);
    const vehicleStatus = this.policy.resolveVehicleStatus({
      currentVehicleStatus,
      subjectOpenAt: false,
      wasOpenAt: this.policy.isOpenAt(current, instant),
      openOtherCount,
    });

    const cancelled = await this.maintenances.cancel(maintenanceId, vehicleStatus);
    if (!cancelled) throw new NotFoundError('Manutenção não encontrada.', { id: maintenanceId });
    return toMaintenanceDto(cancelled);
  }

  /**
   * Manutenções abertas do veículo que cobrem o instante informado.
   * É a consulta de disponibilidade usada pelo agendamento de aulas (RN-04/RN-10).
   */
  async listBlockingForVehicle(vehicleId: unknown, at: Date): Promise<readonly MaintenanceRecord[]> {
    const id = requireId(vehicleId, 'vehicleId');
    return this.maintenances.listOpenByVehicle(id, at);
  }
}

function assertPeriod(startAt: Date, endAt: Date | null): void {
  if (endAt !== null && endAt.getTime() < startAt.getTime()) {
    throw new ValidationError('A data/hora final não pode ser anterior à inicial.', {
      field: 'endAt',
    });
  }
}

function assertTransition(from: MaintenanceStatus, to: MaintenanceStatus): void {
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new BusinessRuleError(
      `Transição de status inválida: ${STATUS_LABELS[from]} → ${STATUS_LABELS[to]}. ` +
        'Manutenções concluídas ou canceladas não podem voltar a outro status.',
      { from, to },
    );
  }
}

export function toMaintenanceDto(record: MaintenanceAdminRecord): MaintenanceDto {
  return {
    id: record.id,
    vehicleId: record.vehicleId,
    vehiclePlate: record.vehiclePlate,
    type: record.type,
    description: record.description,
    status: record.status as MaintenanceStatusDto,
    startAt: record.startAt.toISOString(),
    endAt: record.endAt ? record.endAt.toISOString() : null,
    cost: record.cost,
    notes: record.notes,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
