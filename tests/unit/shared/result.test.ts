import { describe, expect, it } from 'vitest';
import { fail, ok, type ApiResult } from '../../../src/shared/result';

describe('ApiResult helpers', () => {
  it('cria resposta de sucesso com dados', () => {
    const result = ok({ version: '1.0.0' });

    expect(result).toEqual<ApiResult<{ version: string }>>({
      ok: true,
      data: { version: '1.0.0' },
    });
  });

  it('cria resposta de falha sem detalhes', () => {
    const result = fail('VALIDATION_ERROR', 'Dados inválidos.');

    expect(result).toEqual({
      ok: false,
      error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.' },
    });
  });

  it('inclui detalhes quando informados', () => {
    const result = fail('CONFLICT', 'Conflito de horário.', { field: 'startAt' });

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'CONFLICT',
        message: 'Conflito de horário.',
        details: { field: 'startAt' },
      },
    });
  });
});
