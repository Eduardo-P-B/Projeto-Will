import { ExternalApiError } from '../../domain/errors';
import type { FipeGateway, FipeQuote } from '../../domain/gateways';
import { getJson, TtlCache, type HttpJsonOptions } from './httpJson';

interface RawFipe {
  valor?: unknown;
  marca?: unknown;
  modelo?: unknown;
  anoModelo?: unknown;
  combustivel?: unknown;
  codigoFipe?: unknown;
  mesReferencia?: unknown;
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** `"R$ 62.000,50"` → `"62000.50"`; `null` se não for um valor monetário válido. */
export function parseBrlToDecimal(raw: string): string | null {
  const cleaned = raw.replace(/R\$/gi, '').replace(/\s+/g, '').replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned).toFixed(2);
}

/** API 3/4: valor de referência FIPE (BrasilAPI). Cache por código (ADR-005). */
export class BrasilApiFipeGateway implements FipeGateway {
  private readonly cache: TtlCache<readonly FipeQuote[] | null>;

  constructor(
    private readonly options: HttpJsonOptions & { baseUrl?: string; cacheTtlMs?: number } = {},
  ) {
    this.cache = new TtlCache(options.cacheTtlMs ?? 6 * 60 * 60 * 1000);
  }

  async quote(fipeCode: string, modelYear?: number): Promise<FipeQuote | null> {
    const code = fipeCode.trim();
    if (!/^[0-9]{6}-[0-9]$/.test(code)) {
      throw new ExternalApiError('Código FIPE inválido. Use o formato 000000-0.', {
        field: 'fipeCode',
      });
    }
    let quotes = this.cache.get(code);
    if (quotes === undefined) {
      quotes = await this.fetchQuotes(code);
      this.cache.set(code, quotes);
    }
    if (quotes === null || quotes.length === 0) return null;
    if (modelYear !== undefined) {
      const exact = quotes.find((q) => q.modelYear === modelYear);
      if (exact) return exact;
    }
    // Sem ano (ou ano sem cotação): usa o modelo mais recente.
    return [...quotes].sort((a, b) => b.modelYear - a.modelYear)[0] ?? null;
  }

  private async fetchQuotes(code: string): Promise<readonly FipeQuote[] | null> {
    const base = this.options.baseUrl ?? 'https://brasilapi.com.br/api/fipe/preco/v1';
    try {
      const payload = await getJson(`${base}/${code}`, 'Serviço FIPE', this.options);
      if (!Array.isArray(payload))
        throw new ExternalApiError('Resposta inesperada do serviço FIPE.');
      const quotes: FipeQuote[] = [];
      for (const raw of payload as Array<RawFipe | null>) {
        if (!raw || typeof raw !== 'object') continue;
        const value = parseBrlToDecimal(text(raw.valor));
        const year = Number(raw.anoModelo);
        if (value === null || !Number.isInteger(year)) continue;
        quotes.push({
          fipeCode: text(raw.codigoFipe) || code,
          brand: text(raw.marca),
          model: text(raw.modelo),
          modelYear: year,
          fuel: text(raw.combustivel),
          referenceMonth: text(raw.mesReferencia),
          value,
        });
      }
      return quotes;
    } catch (error) {
      // 404 = código inexistente; qualquer outra falha segue como erro externo.
      if (error instanceof ExternalApiError && error.details?.status === 404) return null;
      throw error;
    }
  }
}
