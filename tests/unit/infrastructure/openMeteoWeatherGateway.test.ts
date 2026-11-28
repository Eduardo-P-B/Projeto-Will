import { describe, expect, it, vi } from 'vitest';
import { WeatherCondition } from '../../../src/main/domain/enums';
import {
  getJson,
  TtlCache,
  type FetchLike,
} from '../../../src/main/infrastructure/external/httpJson';
import { OpenMeteoWeatherGateway } from '../../../src/main/infrastructure/external/openMeteoWeatherGateway';

const NOW = new Date('2026-11-27T12:00:00Z');
const noSleep = async (): Promise<void> => undefined;

function okResponse(body: unknown): ReturnType<FetchLike> {
  return Promise.resolve({ ok: true, status: 200, json: async () => body });
}

function hourly(hour: string, precipitation: number, probability: number, code: number) {
  return {
    hourly: {
      time: [`2026-11-28T${hour}:00`],
      precipitation: [precipitation],
      precipitation_probability: [probability],
      weather_code: [code],
    },
  };
}

function gateway(fetchImpl: FetchLike) {
  return new OpenMeteoWeatherGateway({ fetchImpl, now: () => NOW, sleep: noSleep, retries: 1 });
}

describe('OpenMeteoWeatherGateway.classify (WMO → condição)', () => {
  const classify = (code: number | null, mm: number | null) =>
    OpenMeteoWeatherGateway.classify(code, mm, 25, 0.5);

  it('céu limpo/nublado e neblina não bloqueiam', () => {
    expect(classify(0, 0).condition).toBe(WeatherCondition.Clear);
    expect(classify(3, 0).condition).toBe(WeatherCondition.Clear);
    expect(classify(45, 0).condition).toBe(WeatherCondition.Clear);
    expect(classify(null, null).condition).toBe(WeatherCondition.Clear);
  });

  it('chuva leve e moderada vira Rain', () => {
    expect(classify(61, 1).condition).toBe(WeatherCondition.Rain);
    expect(classify(80, 2).condition).toBe(WeatherCondition.Rain);
    expect(classify(0, 0.6).condition).toBe(WeatherCondition.Rain);
  });

  it('chuva forte e tempestade viram HeavyRain', () => {
    expect(classify(65, 9).condition).toBe(WeatherCondition.HeavyRain);
    expect(classify(95, 3).condition).toBe(WeatherCondition.HeavyRain);
    expect(classify(0, 8).condition).toBe(WeatherCondition.HeavyRain);
  });

  it('precipitação extrema indica risco de alagamento (RN-07)', () => {
    expect(classify(82, 30)).toEqual({ condition: WeatherCondition.FloodRisk, floodRisk: true });
  });
});

describe('OpenMeteoWeatherGateway.getForecast', () => {
  it('consulta o horário da aula em UTC e devolve a condição', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => okResponse(hourly('14', 9, 85, 65)));
    const forecast = await gateway(fetchImpl).getForecast({
      date: new Date('2026-11-28T14:20:00Z'),
    });
    expect(forecast.condition).toBe(WeatherCondition.HeavyRain);
    expect(forecast.rainProbabilityPercent).toBe(85);
    expect(forecast.floodRisk).toBe(false);
    const url = String(fetchImpl.mock.calls[0]?.[0]);
    expect(url).toContain('timezone=UTC');
    expect(url).toContain('start_date=2026-11-28');
  });

  it('usa cache por hora e local: a segunda consulta não chama a API', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => okResponse(hourly('14', 0, 10, 1)));
    const g = gateway(fetchImpl);
    await g.getForecast({ date: new Date('2026-11-28T14:00:00Z') });
    await g.getForecast({ date: new Date('2026-11-28T14:45:00Z') });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('timeout/sem rede degrada para unknown em vez de lançar (RN-08)', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => Promise.reject(new Error('ENOTFOUND')));
    const forecast = await gateway(fetchImpl).getForecast({
      date: new Date('2026-11-28T14:00:00Z'),
    });
    expect(forecast.condition).toBe(WeatherCondition.Unknown);
    expect(forecast.summary).toContain('Sem conexão');
    expect(fetchImpl).toHaveBeenCalledTimes(2); // 1 tentativa + 1 retry
  });

  it('data fora do horizonte de 15 dias não chama a API', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => okResponse({}));
    const forecast = await gateway(fetchImpl).getForecast({
      date: new Date('2027-03-01T10:00:00Z'),
    });
    expect(forecast.condition).toBe(WeatherCondition.Unknown);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('resposta sem o horário pedido também degrada para unknown', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => okResponse({ hourly: { time: [] } }));
    const forecast = await gateway(fetchImpl).getForecast({
      date: new Date('2026-11-28T14:00:00Z'),
    });
    expect(forecast.condition).toBe(WeatherCondition.Unknown);
  });
});

describe('getJson', () => {
  it('repete em 5xx e sucede na segunda tentativa', async () => {
    const fetchImpl = vi
      .fn<FetchLike>()
      .mockImplementationOnce(() =>
        Promise.resolve({ ok: false, status: 503, json: async () => ({}) }),
      )
      .mockImplementationOnce(() => okResponse({ ok: true }));
    await expect(
      getJson('https://x.test', 'Teste', { fetchImpl, sleep: noSleep }),
    ).resolves.toEqual({ ok: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('não repete em 4xx e devolve erro externo em pt-BR', async () => {
    const fetchImpl = vi.fn<FetchLike>(() =>
      Promise.resolve({ ok: false, status: 404, json: async () => ({}) }),
    );
    await expect(
      getJson('https://x.test', 'ViaCEP', { fetchImpl, sleep: noSleep }),
    ).rejects.toThrow('ViaCEP recusou');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('envia User-Agent identificando o app', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => okResponse({}));
    await getJson('https://x.test', 'Teste', { fetchImpl });
    expect(fetchImpl.mock.calls[0]?.[1]?.headers?.['User-Agent']).toContain('Autoescola');
  });
});

describe('TtlCache', () => {
  it('expira entradas após o TTL', () => {
    let now = 1000;
    const cache = new TtlCache<string>(100, () => now);
    cache.set('a', 'x');
    expect(cache.get('a')).toBe('x');
    now = 1101;
    expect(cache.get('a')).toBeUndefined();
  });
});
