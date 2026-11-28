import { ValidationError } from '../../domain/errors';
import { MaintenanceStatus } from '../../domain/enums';
import type { MaintenanceListQuery, MaintenanceTypeCode } from '../../domain/repositories/maintenances';
import { optionalId, parsePagedQuery } from './adminValidators';

const MAINTENANCE_TYPES: readonly MaintenanceTypeCode[] = ['preventive', 'corrective', 'inspection'];

const MAINTENANCE_STATUSES: readonly MaintenanceStatus[] = [
  MaintenanceStatus.Scheduled,
  MaintenanceStatus.InProgress,
  MaintenanceStatus.Completed,
  MaintenanceStatus.Cancelled,
];

export function requireMaintenanceType(value: unknown, field = 'type'): MaintenanceTypeCode {
  if (typeof value !== 'string' || !MAINTENANCE_TYPES.includes(value as MaintenanceTypeCode)) {
    throw new ValidationError(
      'Tipo de manutenção inválido. Use preventive, corrective ou inspection.',
      { field, allowed: MAINTENANCE_TYPES },
    );
  }
  return value as MaintenanceTypeCode;
}

export function optionalMaintenanceType(
  value: unknown,
  field = 'type',
): MaintenanceTypeCode | undefined {
  if (value === undefined) return undefined;
  return requireMaintenanceType(value, field);
}

export function requireMaintenanceStatus(value: unknown, field = 'status'): MaintenanceStatus {
  if (typeof value !== 'string' || !MAINTENANCE_STATUSES.includes(value as MaintenanceStatus)) {
    throw new ValidationError(
      'Status de manutenção inválido. Use scheduled, in_progress, completed ou cancelled.',
      { field, allowed: MAINTENANCE_STATUSES },
    );
  }
  return value as MaintenanceStatus;
}

export function optionalMaintenanceStatus(
  value: unknown,
  field = 'status',
): MaintenanceStatus | undefined {
  if (value === undefined) return undefined;
  return requireMaintenanceStatus(value, field);
}

/** ISO 8601 com fuso explícito (Z ou ±hh:mm). Datas sem fuso são rejeitadas para não haver ambiguidade. */
const ISO_DATETIME_WITH_ZONE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;

export function requireDateTime(value: unknown, field: string): Date {
  if (typeof value !== 'string' || !ISO_DATETIME_WITH_ZONE.test(value.trim())) {
    throw new ValidationError(
      `Data/hora inválida: ${field}. Use ISO 8601 com fuso, ex.: 2026-11-27T13:00:00Z.`,
      { field },
    );
  }
  const date = new Date(value.trim());
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`Data/hora inválida: ${field}.`, { field });
  }
  return date;
}

export function optionalDateTime(value: unknown, field: string): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return requireDateTime(value, field);
}

/** Custo em DECIMAL(10,2): até 8 dígitos inteiros e 2 decimais. Devolve string normalizada. */
export function requireCost(value: unknown, field = 'cost'): string {
  const raw = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '';
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(raw)) {
    throw new ValidationError(
      'Custo inválido. Informe um valor decimal não negativo, ex.: 1200.00.',
      { field },
    );
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new ValidationError('Custo inválido. O valor não pode ser negativo.', { field });
  }
  return num.toFixed(2);
}

export function optionalCost(value: unknown, field = 'cost'): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  return requireCost(value, field);
}

export function parseMaintenanceListQuery(input: unknown): MaintenanceListQuery {
  const base = parsePagedQuery(input);
  const raw = (input ?? {}) as Record<string, unknown>;
  const vehicleId = optionalId(raw.vehicleId, 'vehicleId') ?? undefined;
  const status = optionalMaintenanceStatus(raw.status, 'status');
  return {
    ...base,
    ...(vehicleId !== undefined ? { vehicleId } : {}),
    ...(status !== undefined ? { status } : {}),
  };
}
