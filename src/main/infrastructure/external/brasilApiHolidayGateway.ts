import { ExternalApiError } from '../../domain/errors';
import type { Holiday, HolidayGateway } from '../../domain/gateways';
import { getJson, TtlCache, type HttpJsonOptions } from './httpJson';

interface RawHoliday {
  date?: unknown;
  name?: unknown;
}

/** API 4/4: feriados nacionais (BrasilAPI). Cache de 24 h por ano (ADR-005). */
export class BrasilApiHolidayGateway implements HolidayGateway {
  private readonly cache: TtlCache<readonly Holiday[]>;

  constructor(
    private readonly options: HttpJsonOptions & { baseUrl?: string; cacheTtlMs?: number } = {},
  ) {
    this.cache = new TtlCache(options.cacheTtlMs ?? 24 * 60 * 60 * 1000);
  }

  async getHolidays(year: number): Promise<readonly Holiday[]> {
    if (!Number.isInteger(year) || year < 1900 || year > 2199) {
      throw new ExternalApiError('Ano inválido para consulta de feriados.', { year });
    }
    const key = String(year);
    const cached = this.cache.get(key);
    if (cached) return cached;

    const base = this.options.baseUrl ?? 'https://brasilapi.com.br/api/feriados/v1';
    const payload = await getJson(`${base}/${year}`, 'Serviço de feriados', this.options);
    if (!Array.isArray(payload)) {
      throw new ExternalApiError('Resposta inesperada do serviço de feriados.');
    }
    const holidays: Holiday[] = [];
    for (const raw of payload as Array<RawHoliday | null>) {
      if (
        raw &&
        typeof raw.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(raw.date) &&
        typeof raw.name === 'string'
      ) {
        holidays.push({ date: raw.date, name: raw.name });
      }
    }
    this.cache.set(key, holidays);
    return holidays;
  }
}
