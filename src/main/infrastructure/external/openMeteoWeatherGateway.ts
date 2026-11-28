import { WeatherCondition } from '../../domain/enums';
import { ExternalApiError } from '../../domain/errors';
import type { WeatherForecast, WeatherGateway } from '../../domain/gateways';
import { getJson, TtlCache, type HttpJsonOptions } from './httpJson';

/** Local padrão da autoescola (configurável por ambiente; não é inferido do usuário). */
export interface WeatherLocation {
  readonly latitude: number;
  readonly longitude: number;
}

export const DEFAULT_WEATHER_LOCATION: WeatherLocation = {
  latitude: -23.5505,
  longitude: -46.6333,
};

export interface OpenMeteoOptions extends HttpJsonOptions {
  readonly location?: WeatherLocation;
  readonly now?: () => Date;
  /** Chuva (mm/h) a partir da qual há risco de alagamento (RN-07). */
  readonly floodMmPerHour?: number;
  /** Chuva (mm/h) a partir da qual consideramos "chovendo" (RN-06) mesmo sem código WMO de chuva. */
  readonly rainMmPerHour?: number;
  readonly cacheTtlMs?: number;
  readonly baseUrl?: string;
}

const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 66, 67, 80, 81]);
const HEAVY_RAIN_CODES = new Set([65, 82, 95, 96, 99]);
const FORECAST_HORIZON_DAYS = 15;

interface HourlyPayload {
  hourly?: {
    time?: string[];
    precipitation?: Array<number | null>;
    precipitation_probability?: Array<number | null>;
    weather_code?: Array<number | null>;
  };
}

/**
 * API 1/4 (ADR-005): previsão do tempo via Open-Meteo, sem chave de API.
 * Mapeia WMO → `WeatherCondition`. Falha de rede ou data fora do horizonte degrada para
 * `unknown` (RN-08) em vez de lançar: o serviço de agendamento decide o fallback.
 */
export class OpenMeteoWeatherGateway implements WeatherGateway {
  private readonly cache: TtlCache<WeatherForecast>;
  private readonly location: WeatherLocation;
  private readonly now: () => Date;
  private readonly floodMm: number;
  private readonly rainMm: number;
  private readonly baseUrl: string;

  constructor(private readonly options: OpenMeteoOptions = {}) {
    this.cache = new TtlCache<WeatherForecast>(options.cacheTtlMs ?? 30 * 60 * 1000);
    this.location = options.location ?? DEFAULT_WEATHER_LOCATION;
    this.now = options.now ?? (() => new Date());
    this.floodMm = options.floodMmPerHour ?? 25;
    this.rainMm = options.rainMmPerHour ?? 0.5;
    this.baseUrl = options.baseUrl ?? 'https://api.open-meteo.com/v1/forecast';
  }

  async getForecast(input: {
    date: Date;
    latitude?: number;
    longitude?: number;
  }): Promise<WeatherForecast> {
    const latitude = input.latitude ?? this.location.latitude;
    const longitude = input.longitude ?? this.location.longitude;
    const hourKey = input.date.toISOString().slice(0, 13);
    const cacheKey = `${latitude.toFixed(3)},${longitude.toFixed(3)}@${hourKey}`;
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;

    if (!this.withinHorizon(input.date)) {
      return this.unknown(
        input.date,
        'Previsão indisponível para esta data (fora do horizonte de 15 dias).',
      );
    }

    try {
      const forecast = await this.fetchForecast(input.date, latitude, longitude);
      this.cache.set(cacheKey, forecast);
      return forecast;
    } catch (error) {
      if (error instanceof ExternalApiError) {
        return this.unknown(input.date, 'Sem conexão: previsão indisponível.');
      }
      throw error;
    }
  }

  /** Clima mapeado a partir de uma hora da resposta da API. Exposto para teste unitário. */
  static classify(
    weatherCode: number | null | undefined,
    precipitationMm: number | null | undefined,
    floodMmPerHour: number,
    rainMmPerHour: number,
  ): { condition: WeatherCondition; floodRisk: boolean } {
    const mm = precipitationMm ?? 0;
    const floodRisk = mm >= floodMmPerHour;
    if (floodRisk) return { condition: WeatherCondition.FloodRisk, floodRisk: true };
    if (
      (weatherCode !== null && weatherCode !== undefined && HEAVY_RAIN_CODES.has(weatherCode)) ||
      mm >= 7.6
    ) {
      return { condition: WeatherCondition.HeavyRain, floodRisk: false };
    }
    if (
      (weatherCode !== null && weatherCode !== undefined && RAIN_CODES.has(weatherCode)) ||
      mm >= rainMmPerHour
    ) {
      return { condition: WeatherCondition.Rain, floodRisk: false };
    }
    return { condition: WeatherCondition.Clear, floodRisk: false };
  }

  private async fetchForecast(
    date: Date,
    latitude: number,
    longitude: number,
  ): Promise<WeatherForecast> {
    const day = date.toISOString().slice(0, 10);
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      hourly: 'precipitation,precipitation_probability,weather_code',
      timezone: 'UTC',
      start_date: day,
      end_date: day,
    });
    const payload = (await getJson(
      `${this.baseUrl}?${params.toString()}`,
      'Serviço de previsão do tempo',
      this.options,
    )) as HourlyPayload;

    const times = payload.hourly?.time ?? [];
    const target = `${date.toISOString().slice(0, 13)}:00`;
    const index = times.findIndex((t) => t === target);
    if (index < 0) {
      throw new ExternalApiError('Resposta da previsão do tempo sem o horário solicitado.', {
        target,
      });
    }
    const precipitation = payload.hourly?.precipitation?.[index] ?? 0;
    const probability = payload.hourly?.precipitation_probability?.[index] ?? 0;
    const code = payload.hourly?.weather_code?.[index];
    const { condition, floodRisk } = OpenMeteoWeatherGateway.classify(
      code,
      precipitation,
      this.floodMm,
      this.rainMm,
    );
    return {
      date,
      condition,
      rainProbabilityPercent: Math.max(0, Math.min(100, Math.round(probability ?? 0))),
      floodRisk,
      summary: `Precipitação prevista: ${precipitation ?? 0} mm/h`,
    };
  }

  private withinHorizon(date: Date): boolean {
    const nowMs = this.now().getTime();
    const diffDays = (date.getTime() - nowMs) / (24 * 60 * 60 * 1000);
    return diffDays >= -1 && diffDays <= FORECAST_HORIZON_DAYS;
  }

  private unknown(date: Date, summary: string): WeatherForecast {
    return {
      date,
      condition: WeatherCondition.Unknown,
      rainProbabilityPercent: 0,
      floodRisk: false,
      summary,
    };
  }
}
