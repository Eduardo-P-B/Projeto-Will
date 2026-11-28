import type { ApiResult } from '../../../shared/result';
import { fail } from '../../../shared/result';
import { DomainError } from '../../domain/errors';
import { UnauthenticatedError } from '../../application/services/auth/AuthService';

export function toApiError<T = never>(error: unknown): ApiResult<T> {
  if (error instanceof UnauthenticatedError) {
    return fail('UNAUTHENTICATED', error.message);
  }
  if (error instanceof DomainError) {
    const code = error.code === 'VALIDATION_ERROR' ? 'VALIDATION_ERROR' : error.code;
    return fail(code, error.message, error.details);
  }
  if (error instanceof Error) {
    // Não vazar detalhes internos ao renderer.
    const message = error.message?.trim() ? 'Ocorreu um erro interno. Tente novamente.' : 'Ocorreu um erro interno. Tente novamente.';
    void message;
  }
  return fail('INTERNAL_ERROR', 'Ocorreu um erro interno. Tente novamente.');
}
