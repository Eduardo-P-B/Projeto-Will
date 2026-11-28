import path from 'node:path';
import { FileSqlScriptSource } from '../src/main/infrastructure/database/fileSqlScriptSource';
import { MigrationError } from '../src/main/infrastructure/database/migration';
import { MigrationRunner } from '../src/main/infrastructure/database/migrationRunner';
import { MysqlMigrationDatabase } from '../src/main/infrastructure/database/mysqlMigrationDatabase';
import { DatabaseCli } from './cli';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'database', 'migrations');

async function runMigrations(): Promise<void> {
  DatabaseCli.section('Migrations');
  console.log(`Pasta: ${MIGRATIONS_DIR}`);

  const config = DatabaseCli.loadConfig();
  const pool = DatabaseCli.createPool(config);

  try {
    const connection = await pool.getConnection();

    try {
      const runner = new MigrationRunner(
        new FileSqlScriptSource(MIGRATIONS_DIR),
        new MysqlMigrationDatabase(connection),
      );
      const report = await runner.run();

      if (report.applied.length > 0) {
        console.log(`\nAplicadas (${report.applied.length}):`);

        for (const version of report.applied) {
          console.log(`  + ${version}`);
        }
      }

      if (report.skipped.length > 0) {
        console.log(`\nJá aplicadas, ignoradas (${report.skipped.length}):`);

        for (const version of report.skipped) {
          console.log(`  = ${version}`);
        }
      }

      if (report.applied.length === 0 && report.skipped.length === 0) {
        console.log('\nNenhuma migration encontrada em database/migrations.');
      }

      console.log('\nMigrations concluídas com sucesso.\n');
    } finally {
      connection.release();
    }
  } catch (error) {
    if (error instanceof MigrationError) {
      DatabaseCli.fail(error.message);
    }

    const message = error instanceof Error ? error.message : String(error);
    DatabaseCli.fail(`Não foi possível executar as migrations: ${message}`);
  } finally {
    await pool.end();
  }
}

void runMigrations();
