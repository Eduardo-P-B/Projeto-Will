import { config as loadDotEnv } from 'dotenv';

/** Configuração de conexão com o MySQL, lida exclusivamente do ambiente. */
export interface DatabaseConfig {
  readonly host: string;
  readonly port: number;
  readonly user: string;
  readonly password: string;
  readonly database: string;
}

/** Falha de configuração (arquivo `.env` ausente ou variável inválida). */
export class ConfigurationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ConfigurationError';
  }
}

const REQUIRED_KEYS = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'] as const;

type RequiredKey = (typeof REQUIRED_KEYS)[number];

/**
 * Carrega e valida a configuração de banco a partir do `.env` / variáveis de ambiente.
 *
 * Credenciais nunca ficam no código: o `.env` é ignorado pelo Git e o processo falha
 * com mensagem clara em pt-BR quando algo está faltando.
 */
export class EnvironmentConfig {
  static load(envFilePath = '.env'): DatabaseConfig {
    loadDotEnv({ path: envFilePath });

    const missing = REQUIRED_KEYS.filter((key) => process.env[key] === undefined);

    if (missing.length > 0) {
      throw new ConfigurationError(
        `Variáveis de ambiente ausentes: ${missing.join(', ')}. ` +
          'Copie o arquivo `.env.example` para `.env` e preencha os valores do MySQL.',
      );
    }

    const port = EnvironmentConfig.parsePort(EnvironmentConfig.read('DB_PORT'));

    return {
      host: EnvironmentConfig.read('DB_HOST'),
      port,
      user: EnvironmentConfig.read('DB_USER'),
      password: EnvironmentConfig.read('DB_PASSWORD'),
      database: EnvironmentConfig.read('DB_NAME'),
    };
  }

  private static read(key: RequiredKey): string {
    const value = process.env[key];

    if (value === undefined) {
      throw new ConfigurationError(`A variável de ambiente ${key} não foi definida.`);
    }

    return value;
  }

  private static parsePort(raw: string): number {
    const port = Number.parseInt(raw, 10);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ConfigurationError(
        `DB_PORT inválida: "${raw}". Informe um número inteiro entre 1 e 65535.`,
      );
    }

    return port;
  }

  /**
   * Local usado na previsão do tempo (Open-Meteo). Opcional: sem as variáveis, o gateway usa o
   * padrão do projeto. Valores inválidos falham cedo com mensagem clara.
   */
  static loadWeatherLocation(): { latitude: number; longitude: number } | undefined {
    const rawLat = process.env.WEATHER_LATITUDE;
    const rawLon = process.env.WEATHER_LONGITUDE;
    if (rawLat === undefined && rawLon === undefined) return undefined;
    const latitude = Number(rawLat);
    const longitude = Number(rawLon);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new ConfigurationError(`WEATHER_LATITUDE inválida: "${String(rawLat)}". Use um número entre -90 e 90.`);
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new ConfigurationError(`WEATHER_LONGITUDE inválida: "${String(rawLon)}". Use um número entre -180 e 180.`);
    }
    return { latitude, longitude };
  }
}
