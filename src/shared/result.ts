/**
 * Envelope único de resposta da fronteira IPC (ADR-004, seção 5).
 *
 * Toda chamada do renderer atravessa o `preload` e devolve exatamente uma destas formas.
 * Exceções nunca cruzam o IPC: o `errorMapper` do processo principal converte o erro de
 * domínio em `{ code, message }` em pt-BR.
 */
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; details?: unknown } };

export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'BUSINESS_RULE'
  | 'EXTERNAL_API_ERROR'
  | 'INTERNAL_ERROR';

/** Constrói uma resposta de sucesso tipada. */
export function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data };
}

/** Constrói uma resposta de falha tipada, com mensagem em pt-BR. */
export function fail<T = never>(
  code: ErrorCode,
  message: string,
  details?: unknown,
): ApiResult<T> {
  if (details === undefined) {
    return { ok: false, error: { code, message } };
  }

  return { ok: false, error: { code, message, details } };
}
