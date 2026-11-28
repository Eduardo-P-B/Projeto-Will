import { ExternalApiError } from '../../domain/errors';
import type { AddressLookup, CepGateway } from '../../domain/gateways';
import { getJson, TtlCache, type HttpJsonOptions } from './httpJson';

interface ViaCepPayload {
  erro?: unknown;
  cep?: unknown;
  logradouro?: unknown;
  complemento?: unknown;
  bairro?: unknown;
  localidade?: unknown;
  uf?: unknown;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** API 2/4: endereço por CEP (ViaCEP). Cache por CEP durante a sessão (ADR-005). */
export class ViaCepGateway implements CepGateway {
  private readonly cache: TtlCache<AddressLookup | null>;

  constructor(
    private readonly options: HttpJsonOptions & { baseUrl?: string; cacheTtlMs?: number } = {},
  ) {
    this.cache = new TtlCache(options.cacheTtlMs ?? 24 * 60 * 60 * 1000);
  }

  async lookup(cep: string): Promise<AddressLookup | null> {
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) {
      throw new ExternalApiError('CEP inválido: informe 8 dígitos.', { field: 'cep' });
    }
    const cached = this.cache.get(digits);
    if (cached !== undefined) return cached;

    const base = this.options.baseUrl ?? 'https://viacep.com.br/ws';
    const payload = (await getJson(
      `${base}/${digits}/json/`,
      'ViaCEP',
      this.options,
    )) as ViaCepPayload;
    if (payload === null || typeof payload !== 'object') {
      throw new ExternalApiError('Resposta inesperada do ViaCEP.');
    }
    if (payload.erro === true || payload.erro === 'true') {
      this.cache.set(digits, null);
      return null;
    }
    const address: AddressLookup = {
      cep: digits,
      street: text(payload.logradouro),
      complement: text(payload.complemento),
      neighborhood: text(payload.bairro),
      city: text(payload.localidade),
      state: text(payload.uf).toUpperCase(),
    };
    this.cache.set(digits, address);
    return address;
  }
}
