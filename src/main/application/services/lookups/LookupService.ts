import type { AddressLookupDto, FipeQuoteDto, HolidayDto } from '../../../../shared/dto';
import { NotFoundError, ValidationError } from '../../../domain/errors';
import type { CepGateway, FipeGateway, HolidayGateway } from '../../../domain/gateways';

/**
 * Consultas auxiliares a APIs externas (CEP e FIPE). Entrada do renderer é validada aqui;
 * falhas de rede propagam como `ExternalApiError` e a tela mantém o campo editável (ADR-005).
 */
export class LookupService {
  constructor(
    private readonly deps: { cep: CepGateway; fipe: FipeGateway; holidays?: HolidayGateway },
  ) {}

  /** Feriados nacionais do ano (calendário, US-22). Falha externa propaga como `ExternalApiError`. */
  async listHolidays(input: unknown): Promise<readonly HolidayDto[]> {
    const year =
      typeof input === 'object' && input !== null ? (input as { year?: unknown }).year : input;
    if (typeof year !== 'number' || !Number.isInteger(year) || year < 1900 || year > 2199) {
      throw new ValidationError('Ano inválido.', { field: 'year' });
    }
    if (!this.deps.holidays) return [];
    return this.deps.holidays.getHolidays(year);
  }

  async lookupCep(input: unknown): Promise<AddressLookupDto> {
    const raw =
      typeof input === 'object' && input !== null ? (input as { cep?: unknown }).cep : input;
    if (typeof raw !== 'string' || raw.replace(/\D/g, '').length !== 8) {
      throw new ValidationError('CEP inválido: informe 8 dígitos.', { field: 'cep' });
    }
    const address = await this.deps.cep.lookup(raw);
    if (!address) throw new NotFoundError('CEP não encontrado.', { field: 'cep' });
    return address;
  }

  async lookupFipe(input: unknown): Promise<FipeQuoteDto> {
    const raw = (typeof input === 'object' && input !== null ? input : {}) as {
      fipeCode?: unknown;
      modelYear?: unknown;
    };
    if (typeof raw.fipeCode !== 'string' || !/^[0-9]{6}-[0-9]$/.test(raw.fipeCode.trim())) {
      throw new ValidationError('Código FIPE inválido. Use o formato 000000-0.', {
        field: 'fipeCode',
      });
    }
    let modelYear: number | undefined;
    if (raw.modelYear !== undefined && raw.modelYear !== null) {
      if (
        typeof raw.modelYear !== 'number' ||
        !Number.isInteger(raw.modelYear) ||
        raw.modelYear < 1900 ||
        raw.modelYear > 2100
      ) {
        throw new ValidationError('Ano do modelo inválido.', { field: 'modelYear' });
      }
      modelYear = raw.modelYear;
    }
    const quote = await this.deps.fipe.quote(raw.fipeCode.trim(), modelYear);
    if (!quote) throw new NotFoundError('Código FIPE não encontrado.', { field: 'fipeCode' });
    return quote;
  }
}
