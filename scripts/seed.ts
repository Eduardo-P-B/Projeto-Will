import path from 'node:path';
import { FileSqlScriptSource } from '../src/main/infrastructure/database/fileSqlScriptSource';
import { MysqlSeedDatabase } from '../src/main/infrastructure/database/mysqlSeedDatabase';
import { SeedError, SeedRunner } from '../src/main/infrastructure/database/seedRunner';
import { DatabaseCli } from './cli';

const SEEDS_DIR = path.resolve(process.cwd(), 'database', 'seeds');

async function runSeeds(): Promise<void> {
  DatabaseCli.section('Seeds');
  console.log(`Pasta: ${SEEDS_DIR}`);

  const config = DatabaseCli.loadConfig();
  const pool = DatabaseCli.createPool(config);

  try {
    const connection = await pool.getConnection();

    try {
      const runner = new SeedRunner(
        new FileSqlScriptSource(SEEDS_DIR),
        new MysqlSeedDatabase(connection),
      );
      const executed = await runner.run();

      if (executed.length === 0) {
        console.log('\nNenhum seed encontrado em database/seeds.');
      } else {
        console.log(`\nAplicados (${executed.length}):`);

        for (const version of executed) {
          console.log(`  + ${version}`);
        }
      }

      console.log('\nSeeds concluídos com sucesso.\n');
    } finally {
      connection.release();
    }
  } catch (error) {
    if (error instanceof SeedError) {
      DatabaseCli.fail(error.message);
    }

    const message = error instanceof Error ? error.message : String(error);
    DatabaseCli.fail(`Não foi possível executar os seeds: ${message}`);
  } finally {
    await pool.end();
  }
}

void runSeeds();
