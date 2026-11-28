import { ValidationError } from '../../domain/errors';
import { CategoryCode } from '../../domain/enums';
import { Cpf, Email } from '../../domain/value-objects';
import type { PagedQuery } from '../../domain/repositories/admin';

const ROLE_CODES = ['admin', 'instructor', 'student'] as const;
export type RoleCodeValue = (typeof ROLE_CODES)[number];

export function parsePagedQuery(input: unknown): PagedQuery {
  const raw = (input ?? {}) as Record<string, unknown>;
  const page = parsePositiveInt(raw.page, 1, 'page');
  const pageSize = Math.min(parsePositiveInt(raw.pageSize, 10, 'pageSize'), 100);
  const search = typeof raw.search === 'string' && raw.search.trim() ? raw.search.trim() : undefined;
  return { page, pageSize, search };
}

function parsePositiveInt(value: unknown, fallback: number, field: string): number {
  if (value === undefined || value === null || value === '') return fallback;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ValidationError(`Campo inválido: ${field}.`, { field });
  }
  return num;
}

export function requireString(value: unknown, field: string, max = 255): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError(`Campo obrigatório: ${field}.`, { field });
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new ValidationError(`Campo muito longo: ${field}.`, { field, max });
  }
  return trimmed;
}

export function optionalString(value: unknown, field: string, max = 255): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new ValidationError(`Campo inválido: ${field}.`, { field });
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) throw new ValidationError(`Campo muito longo: ${field}.`, { field, max });
  return trimmed;
}

export function requireEmail(value: unknown, field = 'email'): string {
  const raw = requireString(value, field, 255);
  return Email.create(raw).value;
}

export function optionalEmail(value: unknown, field = 'email'): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new ValidationError(`Campo inválido: ${field}.`, { field });
  const trimmed = value.trim();
  if (!trimmed) return null;
  return Email.create(trimmed).value;
}

export function requirePassword(value: unknown, field = 'password'): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new ValidationError('Senha é obrigatória.', { field });
  }
  if (value.length < 8) {
    throw new ValidationError('A senha deve ter pelo menos 8 caracteres.', { field });
  }
  if (value.length > 128) {
    throw new ValidationError('A senha deve ter no máximo 128 caracteres.', { field });
  }
  return value;
}

export function optionalPassword(value: unknown, field = 'password'): string | undefined {
  if (value === undefined) return undefined;
  return requirePassword(value, field);
}

export function requireRole(value: unknown, field = 'role'): RoleCodeValue {
  if (typeof value !== 'string' || !ROLE_CODES.includes(value as RoleCodeValue)) {
    throw new ValidationError('Perfil inválido.', { field });
  }
  return value as RoleCodeValue;
}

export function optionalRole(value: unknown, field = 'role'): RoleCodeValue | undefined {
  if (value === undefined) return undefined;
  return requireRole(value, field);
}

export function requireBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') throw new ValidationError(`Campo inválido: ${field}.`, { field });
  return value;
}

export function optionalBoolean(value: unknown, field: string): boolean | undefined {
  if (value === undefined) return undefined;
  return requireBoolean(value, field);
}

export function requireCpf(value: unknown, field = 'cpf'): string {
  const raw = requireString(value, field, 14);
  return Cpf.create(raw).value;
}

export function optionalCpf(value: unknown, field = 'cpf'): string | undefined {
  if (value === undefined) return undefined;
  return requireCpf(value, field);
}

export function optionalDate(value: unknown, field: string): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new ValidationError(`Campo inválido: ${field}.`, { field });
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) throw new ValidationError(`Data inválida: ${field}. Use AAAA-MM-DD.`, { field });
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (
    date.getUTCFullYear() !== Number(m[1]) ||
    date.getUTCMonth() !== Number(m[2]) - 1 ||
    date.getUTCDate() !== Number(m[3])
  ) {
    throw new ValidationError(`Data inválida: ${field}.`, { field });
  }
  return date;
}

export function optionalPhone(value: unknown, field = 'phone'): string | null | undefined {
  const v = optionalString(value, field, 20);
  if (v === undefined || v === null) return v;
  const digits = v.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 11) {
    throw new ValidationError('Telefone inválido. Informe DDD + número.', { field });
  }
  return digits;
}

export function optionalCep(value: unknown, field = 'cep'): string | null | undefined {
  const v = optionalString(value, field, 9);
  if (v === undefined || v === null) return v;
  const digits = v.replace(/\D/g, '');
  if (digits.length !== 8) throw new ValidationError('CEP inválido. Informe 8 dígitos.', { field });
  return digits;
}

export function optionalState(value: unknown, field = 'state'): string | null | undefined {
  const v = optionalString(value, field, 2);
  if (v === undefined || v === null) return v;
  if (!/^[A-Za-z]{2}$/.test(v)) throw new ValidationError('UF inválida.', { field });
  return v.toUpperCase();
}

export function optionalId(value: unknown, field: string): string | null | undefined {
  const v = optionalString(value, field, 64);
  if (v === undefined || v === null) return v;
  if (!/^\d+$/.test(v) && !/^[\w-]+$/.test(v)) {
    throw new ValidationError(`Identificador inválido: ${field}.`, { field });
  }
  return v;
}

export function requireId(value: unknown, field = 'id'): string {
  const v = requireString(value, field, 64);
  if (!/^\d+$/.test(v) && !/^[\w-]+$/.test(v)) {
    throw new ValidationError(`Identificador inválido: ${field}.`, { field });
  }
  return v;
}

export const STUDENT_STATUSES = ['active', 'inactive', 'completed', 'cancelled'] as const;
export type StudentStatusValue = (typeof STUDENT_STATUSES)[number];

export function optionalStudentStatus(value: unknown, field = 'status'): StudentStatusValue | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !STUDENT_STATUSES.includes(value as StudentStatusValue)) {
    throw new ValidationError('Status do aluno inválido.', { field });
  }
  return value as StudentStatusValue;
}

export function requireStudentStatus(value: unknown, field = 'status'): StudentStatusValue {
  const v = optionalStudentStatus(value, field);
  if (!v) throw new ValidationError('Status do aluno inválido.', { field });
  return v;
}

export const VEHICLE_STATUSES = ['available', 'maintenance', 'inactive'] as const;
export type VehicleStatusValue = (typeof VEHICLE_STATUSES)[number];

export function optionalVehicleStatus(value: unknown, field = 'status'): VehicleStatusValue | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !VEHICLE_STATUSES.includes(value as VehicleStatusValue)) {
    throw new ValidationError('Status do veículo inválido.', { field });
  }
  return value as VehicleStatusValue;
}

export function requireVehicleStatus(value: unknown, field = 'status'): VehicleStatusValue {
  const v = optionalVehicleStatus(value, field);
  if (!v) throw new ValidationError('Status do veículo inválido.', { field });
  return v;
}

export function requirePlate(value: unknown, field = 'plate'): string {
  const raw = requireString(value, field, 10);
  const normalized = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normalized)) {
    throw new ValidationError('Placa inválida. Use o padrão Mercosul ou anterior.', { field });
  }
  return normalized;
}

export function optionalPlate(value: unknown, field = 'plate'): string | undefined {
  if (value === undefined) return undefined;
  return requirePlate(value, field);
}

export function requireCnhNumber(value: unknown, field = 'cnhNumber'): string {
  const raw = requireString(value, field, 20);
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 11) {
    throw new ValidationError('Número de CNH inválido.', { field });
  }
  return digits;
}

export function optionalCnhNumber(value: unknown, field = 'cnhNumber'): string | undefined {
  if (value === undefined) return undefined;
  return requireCnhNumber(value, field);
}

export function requireCnhCategory(value: unknown, field = 'cnhCategory'): string {
  const raw = requireString(value, field, 10).toUpperCase();
  if (!/^[A-E]{1,5}$/.test(raw)) {
    throw new ValidationError('Categoria da CNH inválida.', { field });
  }
  return raw;
}

export function optionalCnhCategory(value: unknown, field = 'cnhCategory'): string | undefined {
  if (value === undefined) return undefined;
  return requireCnhCategory(value, field);
}

export function requireCategoryIds(value: unknown, field = 'categoryIds'): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new ValidationError('Informe ao menos uma categoria.', { field });
  }
  const ids = value.map((v, i) => requireId(v, `${field}[${i}]`));
  return [...new Set(ids)];
}

export function optionalCategoryIds(value: unknown, field = 'categoryIds'): string[] | undefined {
  if (value === undefined) return undefined;
  return requireCategoryIds(value, field);
}

export function requireModelYear(value: unknown, field = 'modelYear'): number {
  const num = typeof value === 'number' ? value : Number(value);
  const currentYear = new Date().getUTCFullYear() + 1;
  if (!Number.isInteger(num) || num < 1900 || num > currentYear) {
    throw new ValidationError(`Ano do modelo inválido. Informe um ano entre 1900 e ${currentYear}.`, { field });
  }
  return num;
}

export function optionalModelYear(value: unknown, field = 'modelYear'): number | undefined {
  if (value === undefined) return undefined;
  return requireModelYear(value, field);
}

export function optionalFipeValue(value: unknown, field = 'fipeValue'): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const raw = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : null;
  if (raw === null) throw new ValidationError('Valor FIPE inválido.', { field });
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    throw new ValidationError('Valor FIPE inválido. Use formato decimal, ex.: 45000.00.', { field });
  }
  const num = Number(raw);
  if (Number.isNaN(num) || num < 0) {
    throw new ValidationError('Valor FIPE inválido.', { field });
  }
  return num.toFixed(2);
}

const CATEGORY_CODES: readonly string[] = Object.values(CategoryCode);

/**
 * Valida o código de categoria contra o enum de domínio `CategoryCode`.
 * A normalização é apenas de caixa/espaços: o valor aceito é o do enum (A, B, C, D, E, AB, ACC).
 */
export function requireCategoryCode(value: unknown, field = 'code'): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new ValidationError('Campo obrigatório: code.', { field });
  }
  const normalized = value.trim().toUpperCase();
  if (!CATEGORY_CODES.includes(normalized)) {
    throw new ValidationError(
      'Código de categoria inválido. Use A, B, C, D, E, AB ou ACC.',
      { field, allowed: CATEGORY_CODES },
    );
  }
  return normalized;
}

export function optionalCategoryCode(value: unknown, field = 'code'): string | undefined {
  if (value === undefined) return undefined;
  return requireCategoryCode(value, field);
}
