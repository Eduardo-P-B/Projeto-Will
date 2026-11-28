import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import type { MigrationDatabase, MigrationRecord } from './migration';

const CREATE_MIGRATIONS_TABLE = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(191) NOT NULL,
  checksum CHAR(64) NOT NULL,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`;

interface MigrationRow extends RowDataPacket {
  version: string;
  checksum: string;
}

/**
 * Implementação MySQL do runner de migrations.
 *
 * Observação: o MySQL faz commit implícito em comandos DDL (`CREATE TABLE`, `ALTER TABLE`).
 * A transação protege o registro em `schema_migrations` e os comandos DML, mas um DDL que
 * falhe no meio deixa o schema parcial — migrations devem ser pequenas e revisadas.
 */
export class MysqlMigrationDatabase implements MigrationDatabase {
  constructor(private readonly connection: PoolConnection) {}

  async ensureSchema(): Promise<void> {
    await this.connection.query(CREATE_MIGRATIONS_TABLE);
  }

  async listApplied(): Promise<readonly MigrationRecord[]> {
    const [rows] = await this.connection.query<MigrationRow[]>(
      'SELECT version, checksum FROM schema_migrations ORDER BY version ASC',
    );

    return rows.map((row) => ({ version: row.version, checksum: row.checksum }));
  }

  async apply(
    version: string,
    checksum: string,
    statements: readonly string[],
  ): Promise<void> {
    await this.connection.beginTransaction();

    try {
      for (const statement of statements) {
        await this.connection.query(statement);
      }

      await this.connection.query(
        'INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)',
        [version, checksum],
      );
      await this.connection.commit();
    } catch (error) {
      await this.connection.rollback();
      throw error;
    }
  }
}
