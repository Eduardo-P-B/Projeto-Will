import type { WeatherCondition } from '../enums';

export interface WeatherForecast {
  readonly date: Date;
  readonly condition: WeatherCondition;
  readonly rainProbabilityPercent: number;
  readonly floodRisk: boolean;
  readonly summary?: string;
}

export interface WeatherGateway {
  getForecast(input: { date: Date; latitude?: number; longitude?: number }): Promise<WeatherForecast>;
}

export interface Clock {
  now(): Date;
}

/** Feriado nacional (API 4/4 — ADR-005). `date` em `YYYY-MM-DD`. */
export interface Holiday {
  readonly date: string;
  readonly name: string;
}

export interface HolidayGateway {
  /** Lança `ExternalApiError` quando o serviço está indisponível; o chamador decide o fallback. */
  getHolidays(year: number): Promise<readonly Holiday[]>;
}

/** Endereço resolvido por CEP (API 2/4 — ADR-005). */
export interface AddressLookup {
  readonly cep: string;
  readonly street: string;
  readonly complement: string;
  readonly neighborhood: string;
  readonly city: string;
  readonly state: string;
}

export interface CepGateway {
  /** `null` quando o CEP não existe. Lança `ExternalApiError` em falha de rede. */
  lookup(cep: string): Promise<AddressLookup | null>;
}

/** Valor de referência FIPE (API 3/4 — ADR-005). `value` em decimal com 2 casas (`"62000.00"`). */
export interface FipeQuote {
  readonly fipeCode: string;
  readonly brand: string;
  readonly model: string;
  readonly modelYear: number;
  readonly fuel: string;
  readonly referenceMonth: string;
  readonly value: string;
}

export interface FipeGateway {
  /** `null` quando o código FIPE não existe. Lança `ExternalApiError` em falha de rede. */
  quote(fipeCode: string, modelYear?: number): Promise<FipeQuote | null>;
}
