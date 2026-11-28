import type { PoolConnection } from 'mysql2/promise';
import type { SeedDatabase } from './seedRunner';

/** Implementação MySQL da porta de seeds: um arquivo = uma transação. */
export class MysqlSeedDatabase implements SeedDatabase {
  constructor(private readonly connection: PoolConnection) {}

  async execute(statements: readonly string[]): Promise<void> {
    await this.connection.beginTransaction();

    try {
      for (const statement of statements) {
        await this.connection.query(statement);
      }

      await this.connection.commit();
    } catch (error) {
      await this.connection.rollback();
      throw error;
    }
  }
}
