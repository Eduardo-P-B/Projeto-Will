import { describe, expect, it } from 'vitest';
import { CategoryCode } from '../../../src/main/domain/enums';
import { ValidationError } from '../../../src/main/domain/errors';
import { Category, Cpf, DateRange, Email, Plate } from '../../../src/main/domain/value-objects';

describe('Value Objects', () => {
  it('valida CPF válido e rejeita inválido', () => {
    expect(Cpf.create('529.982.247-25').value).toBe('52998224725');
    expect(() => Cpf.create('111.111.111-11')).toThrow(ValidationError);
    expect(() => Cpf.create('123')).toThrow('CPF inválido.');
  });

  it('valida Email', () => {
    expect(Email.create(' Teste@Email.com ').value).toBe('teste@email.com');
    expect(() => Email.create('invalido')).toThrow(ValidationError);
  });

  it('valida Placa', () => {
    expect(Plate.create('abc1d23').value).toBe('ABC1D23');
    expect(() => Plate.create('AAA-000')).toThrow(ValidationError);
  });

  it('valida Categoria', () => {
    expect(Category.create('b').code).toBe(CategoryCode.B);
    expect(() => Category.create('Z')).toThrow(ValidationError);
  });

  it('valida DateRange e sobreposição', () => {
    const a = new DateRange(new Date('2026-11-26T10:00:00Z'), new Date('2026-11-26T11:00:00Z'));
    const b = new DateRange(new Date('2026-11-26T10:30:00Z'), new Date('2026-11-26T11:30:00Z'));
    const c = new DateRange(new Date('2026-11-26T11:00:00Z'), new Date('2026-11-26T12:00:00Z'));
    expect(a.overlaps(b)).toBe(true);
    expect(a.overlaps(c)).toBe(false);
    expect(() => new DateRange(new Date('2026-11-26T11:00:00Z'), new Date('2026-11-26T10:00:00Z'))).toThrow(
      ValidationError,
    );
  });
});
