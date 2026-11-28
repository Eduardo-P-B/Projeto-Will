import { ValidationError } from '../../domain/errors';

export function assertNonEmpty(value: string, field: string): void {
  if (!value || !value.trim()) {
    throw new ValidationError(`Campo obrigatório: ${field}.`, { field });
  }
}

export function assertDate(value: Date, field: string): Date {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new ValidationError(`Data inválida: ${field}.`, { field });
  }
  return value;
}
