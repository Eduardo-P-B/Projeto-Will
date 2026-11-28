import { createPool, type Pool } from 'mysql2/promise';
import {
  ConfigurationError,
  EnvironmentConfig,
  type DatabaseConfig,
} from '../src/main/infrastructure/config/env';

/** Apoio comum aos CLIs de banco (`db:migrate`, `db:seed`). */
export class DatabaseCli {
  static loadConfig(): DatabaseConfig {
    try {
      return EnvironmentConfig.load();
    } catch (error) {
      if (error instanceof ConfigurationError) {
        DatabaseCli.fail(error.message);
      }

      throw error;
    }
  }

  static createPool(config: DatabaseConfig): Pool {
    return createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 2,
      charset: 'utf8mb4',
      timezone: 'Z',
    });
  }

  static section(title: string): void {
    console.log(`\n=== ${title} ===`);
  }

  /** Imprime o erro em pt-BR e encerra o processo com código de falha. */
  static fail(message: string): never {
    console.error(`\n[erro] ${message}\n`);
    process.exit(1);
  }
}
