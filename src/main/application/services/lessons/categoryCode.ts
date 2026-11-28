import { CategoryCode } from '../../../domain/enums';
import { ValidationError } from '../../../domain/errors';

const CODES = Object.values(CategoryCode) as string[];

/** Resolve o código textual da categoria (tabela `categories`) para o enum do domínio. */
export function toCategoryCode(code: string): CategoryCode {
  const normalized = code.trim().toUpperCase();
  if (!CODES.includes(normalized)) {
    throw new ValidationError('Categoria sem correspondência no domínio.', {
      field: 'categoryId',
      code,
    });
  }
  return normalized as CategoryCode;
}
