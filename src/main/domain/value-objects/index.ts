import { ValidationError } from '../errors';
import { CategoryCode } from '../enums';

abstract class StringValueObject {
  protected constructor(readonly value: string) {}

  toString(): string {
    return this.value;
  }
}

export class Cpf extends StringValueObject {
  private constructor(value: string) {
    super(value);
  }

  static create(raw: string): Cpf {
    const digits = raw.replace(/\D/g, '');
    if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) {
      throw new ValidationError('CPF inválido.', { field: 'cpf' });
    }
    const calc = (base: string, factor: number): number => {
      let total = 0;
      for (const char of base) {
        total += Number(char) * factor;
        factor -= 1;
      }
      const rest = (total * 10) % 11;
      return rest === 10 ? 0 : rest;
    };
    const d1 = calc(digits.slice(0, 9), 10);
    const d2 = calc(digits.slice(0, 10), 11);
    if (d1 !== Number(digits[9]) || d2 !== Number(digits[10])) {
      throw new ValidationError('CPF inválido.', { field: 'cpf' });
    }
    return new Cpf(digits);
  }
}

export class Email extends StringValueObject {
  private constructor(value: string) {
    super(value);
  }

  static create(raw: string): Email {
    const value = raw.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      throw new ValidationError('E-mail inválido.', { field: 'email' });
    }
    return new Email(value);
  }
}

export class Plate extends StringValueObject {
  private constructor(value: string) {
    super(value);
  }

  static create(raw: string): Plate {
    const value = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(value)) {
      throw new ValidationError('Placa inválida.', { field: 'plate' });
    }
    return new Plate(value);
  }
}

export class Category extends StringValueObject {
  readonly code: CategoryCode;

  private constructor(code: CategoryCode) {
    super(code);
    this.code = code;
  }

  static create(raw: string): Category {
    const normalized = raw.trim().toUpperCase();
    const code = Object.values(CategoryCode).find((item) => item === normalized);
    if (!code) {
      throw new ValidationError('Categoria inválida.', { field: 'category' });
    }
    return new Category(code);
  }

  static fromCode(code: CategoryCode): Category {
    return new Category(code);
  }
}

export class DateRange {
  constructor(
    readonly startAt: Date,
    readonly endAt: Date,
  ) {
    if (!(startAt instanceof Date) || !(endAt instanceof Date) || Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new ValidationError('Período inválido.', { field: 'period' });
    }
    if (endAt.getTime() <= startAt.getTime()) {
      throw new ValidationError('A data/hora final deve ser maior que a inicial.', {
        field: 'period',
      });
    }
  }

  overlaps(other: DateRange): boolean {
    return this.startAt.getTime() < other.endAt.getTime() && other.startAt.getTime() < this.endAt.getTime();
  }
}
