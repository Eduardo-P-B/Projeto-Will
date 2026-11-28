import type { SettingDto } from '../../../../shared/dto';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../domain/errors';
import { FEDERAL_FLOOR } from '../../../domain/legislation/federalFloor';
import type { SettingRecord, SettingsRepository } from '../../../domain/repositories';
import { optionalString, requireId } from '../../validators/adminValidators';

export interface SettingsActor {
  readonly id: string;
  readonly role: string;
}

/** Leitura tolerante usada pelas regras (nunca derruba o fluxo se a configuração estiver ausente). */
export interface SettingsReader {
  getInteger(key: string, fallback: number): Promise<number>;
}

interface IntegerRule {
  readonly min: number;
  readonly max: number;
  readonly hint: string;
}

/**
 * Limites por parâmetro editável. Parâmetros do cliente só podem endurecer o piso federal (ADR-009):
 * a capacidade da turma nunca passa de 15 (RN-09).
 */
const INTEGER_RULES: Readonly<Record<string, IntegerRule>> = {
  'theory.class.maxStudents': {
    min: 1,
    max: FEDERAL_FLOOR.theoryClassMaxStudents,
    hint: 'No máximo 15 alunos por turma (RN-09).',
  },
  'scheduling.reminderHoursBefore': { min: 1, max: 168, hint: 'Informe de 1 a 168 horas.' },
  'weather.rainProbabilityBlockMotorcycle': {
    min: 0,
    max: 100,
    hint: 'Informe uma porcentagem de 0 a 100.',
  },
};

const toDto = (s: SettingRecord): SettingDto => ({
  id: s.id,
  key: s.key,
  scope: s.scope,
  uf: s.uf,
  valueType: s.valueType,
  value: s.value,
  description: s.description,
  legalReference: s.legalReference,
  editable: s.editable,
  updatedAt: s.updatedAt.toISOString(),
});

/** Parâmetros legais e de negócio (US-37). O piso federal é somente leitura. */
export class SettingsService implements SettingsReader {
  constructor(
    private readonly repository: SettingsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async list(): Promise<readonly SettingDto[]> {
    return (await this.repository.list()).map(toDto);
  }

  async update(actor: SettingsActor, input: unknown): Promise<SettingDto> {
    if (actor.role !== 'admin')
      throw new ForbiddenError('Você não tem permissão para alterar parâmetros.');
    if (typeof input !== 'object' || input === null)
      throw new ValidationError('Dados inválidos.', { field: 'input' });
    const raw = input as { id?: unknown; value?: unknown; reason?: unknown };
    const id = requireId(raw.id, 'id');
    const reason = optionalString(raw.reason, 'reason', 255) ?? null;

    const current = await this.repository.findById(id);
    if (!current) throw new NotFoundError('Parâmetro não encontrado.', { id });
    if (!current.editable || current.scope === 'federal') {
      throw new BusinessRuleError(
        'Este parâmetro é piso legal federal e não pode ser alterado pela interface.',
        {
          code: 'SETTING_NOT_EDITABLE',
        },
      );
    }
    const value = this.normalize(current, raw.value);
    if (value === current.value) return toDto(current);

    const updated = await this.repository.update({
      id,
      newValue: value,
      changedByUserId: actor.id,
      reason,
      changedAt: this.now(),
    });
    if (!updated) throw new NotFoundError('Parâmetro não encontrado.', { id });
    return toDto(updated);
  }

  async getInteger(key: string, fallback: number): Promise<number> {
    try {
      const setting = await this.repository.findByKey(key);
      const parsed = setting ? Number(setting.value) : Number.NaN;
      const rule = INTEGER_RULES[key];
      if (!Number.isInteger(parsed)) return fallback;
      if (rule && (parsed < rule.min || parsed > rule.max)) return fallback;
      return parsed;
    } catch {
      return fallback;
    }
  }

  private normalize(current: SettingRecord, value: unknown): string {
    switch (current.valueType) {
      case 'integer': {
        const n =
          typeof value === 'number'
            ? value
            : typeof value === 'string' && value.trim() !== ''
              ? Number(value)
              : Number.NaN;
        if (!Number.isInteger(n))
          throw new ValidationError('Informe um número inteiro.', { field: 'value' });
        const rule = INTEGER_RULES[current.key];
        if (rule && (n < rule.min || n > rule.max)) {
          throw new ValidationError(rule.hint, { field: 'value', min: rule.min, max: rule.max });
        }
        if (n < 0) throw new ValidationError('O valor não pode ser negativo.', { field: 'value' });
        return String(n);
      }
      case 'boolean':
        if (typeof value !== 'boolean')
          throw new ValidationError('Informe verdadeiro ou falso.', { field: 'value' });
        return value ? 'true' : 'false';
      default: {
        if (typeof value !== 'string' || value.trim() === '' || value.length > 2000) {
          throw new ValidationError('Informe um valor de até 2000 caracteres.', { field: 'value' });
        }
        return value.trim();
      }
    }
  }
}
