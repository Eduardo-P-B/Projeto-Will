import { CategoryCode, LessonStatus, VehicleStatus } from '../../../domain/enums';

const CATEGORY_CODES = Object.values(CategoryCode) as string[];
const LESSON_STATUSES = Object.values(LessonStatus) as string[];
const VEHICLE_STATUSES = Object.values(VehicleStatus) as string[];

/** Converte o código vindo do banco; valor desconhecido é erro de integridade, nunca silencioso. */
export function toCategoryCode(value: unknown): CategoryCode {
  if (typeof value === 'string' && CATEGORY_CODES.includes(value)) return value as CategoryCode;
  throw new Error(`Código de categoria inesperado no banco: ${String(value)}`);
}

export function toLessonStatus(value: unknown): LessonStatus {
  if (typeof value === 'string' && LESSON_STATUSES.includes(value)) return value as LessonStatus;
  throw new Error(`Status de aula inesperado no banco: ${String(value)}`);
}

export function toVehicleStatus(value: unknown): VehicleStatus {
  if (typeof value === 'string' && VEHICLE_STATUSES.includes(value)) return value as VehicleStatus;
  throw new Error(`Status de veículo inesperado no banco: ${String(value)}`);
}

export function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}
