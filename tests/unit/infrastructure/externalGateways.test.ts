import { describe, expect, it, vi } from 'vitest';
import { ExternalApiError } from '../../../src/main/domain/errors';
import {
  BrasilApiFipeGateway,
  parseBrlToDecimal,
} from '../../../src/main/infrastructure/external/brasilApiFipeGateway';
import { BrasilApiHolidayGateway } from '../../../src/main/infrastructure/external/brasilApiHolidayGateway';
import type { FetchLike } from '../../../src/main/infrastructure/external/httpJson';
import { ViaCepGateway } from '../../../src/main/infrastructure/external/viaCepGateway';

const json = (body: unknown, status = 200): ReturnType<FetchLike> =>
  Promise.resolve({ ok: status < 400, status, json: async () => body });
const noSleep = async (): Promise<void> => undefined;

describe('ViaCepGateway (API 2/4)', () => {
  const payload = {
    cep: '01001-000',
    logradouro: 'Praça da Sé',
    complemento: 'lado ímpar',
    bairro: 'Sé',
    localidade: 'São Paulo',
    uf: 'sp',
  };

  it('normaliza o endereço e usa cache por CEP', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => json(payload));
    const gateway = new ViaCepGateway({ fetchImpl, sleep: noSleep });
    const address = await gateway.lookup('01001-000');
    expect(address).toEqual({
      cep: '01001000',
      street: 'Praça da Sé',
      complement: 'lado ímpar',
      neighborhood: 'Sé',
      city: 'São Paulo',
      state: 'SP',
    });
    await gateway.lookup('01001000');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(String(fetchImpl.mock.calls[0]?.[0])).toContain('/01001000/json/');
  });

  it('devolve null para CEP inexistente (erro:true)', async () => {
    const gateway = new ViaCepGateway({ fetchImpl: () => json({ erro: true }), sleep: noSleep });
    expect(await gateway.lookup('99999999')).toBeNull();
  });

  it('rejeita CEP malformado sem chamar a API', async () => {
    const fetchImpl = vi.fn<FetchLike>(() => json({}));
    await expect(new ViaCepGateway({ fetchImpl }).lookup('123')).rejects.toThrow(ExternalApiError);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('falha de rede vira ExternalApiError em pt-BR', async () => {
    const gateway = new ViaCepGateway({
      fetchImpl: () => Promise.reject(new Error('x')),
      sleep: noSleep,
    });
    await expect(gateway.lookup('01001000')).rejects.toThrow('Sem conexão');
  });
});

describe('BrasilApiFipeGateway (API 3/4)', () => {
  const payload = [
    {
      valor: 'R$ 62.000,50',
      marca: 'Fiat',
      modelo: 'Argo',
      anoModelo: 2022,
      combustivel: 'Gasolina',
      codigoFipe: '001267-0',
      mesReferencia: 'novembro de 2026',
    },
    {
      valor: 'R$ 58.000,00',
      marca: 'Fiat',
      modelo: 'Argo',
      anoModelo: 2021,
      combustivel: 'Gasolina',
      codigoFipe: '001267-0',
      mesReferencia: 'novembro de 2026',
    },
  ];

  it('converte BRL para decimal e escolhe o ano pedido', async () => {
    const gateway = new BrasilApiFipeGateway({ fetchImpl: () => json(payload), sleep: noSleep });
    expect((await gateway.quote('001267-0', 2021))?.value).toBe('58000.00');
  });

  it('sem ano usa o modelo mais recente', async () => {
    const gateway = new BrasilApiFipeGateway({ fetchImpl: () => json(payload), sleep: noSleep });
    expect((await gateway.quote('001267-0'))?.modelYear).toBe(2022);
    expect((await gateway.quote('001267-0'))?.value).toBe('62000.50');
  });

  it('código inexistente (404) vira null e formato inválido é rejeitado', async () => {
    const gateway = new BrasilApiFipeGateway({ fetchImpl: () => json({}, 404), sleep: noSleep });
    expect(await gateway.quote('000000-0')).toBeNull();
    await expect(gateway.quote('abc')).rejects.toThrow('Código FIPE inválido');
  });

  it('parseBrlToDecimal', () => {
    expect(parseBrlToDecimal('R$ 1.234,5')).toBe('1234.50');
    expect(parseBrlToDecimal('R$ 900,00')).toBe('900.00');
    expect(parseBrlToDecimal('abc')).toBeNull();
  });
});

describe('BrasilApiHolidayGateway (API 4/4)', () => {
  it('lista feriados do ano, ignora itens malformados e usa cache de 24 h', async () => {
    const fetchImpl = vi.fn<FetchLike>(() =>
      json([
        { date: '2026-11-15', name: 'Proclamação da República', type: 'national' },
        { date: 'x' },
        null,
      ]),
    );
    const gateway = new BrasilApiHolidayGateway({ fetchImpl, sleep: noSleep });
    const holidays = await gateway.getHolidays(2026);
    expect(holidays).toEqual([{ date: '2026-11-15', name: 'Proclamação da República' }]);
    await gateway.getHolidays(2026);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('erro externo propaga ExternalApiError (o serviço decide o fallback)', async () => {
    const gateway = new BrasilApiHolidayGateway({
      fetchImpl: () => Promise.reject(new Error('x')),
      sleep: noSleep,
    });
    await expect(gateway.getHolidays(2026)).rejects.toThrow(ExternalApiError);
  });
});
