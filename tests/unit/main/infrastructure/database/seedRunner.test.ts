import { describe, expect, it } from 'vitest';
import { SeedError, SeedRunner, type SeedDatabase } from '../../../../../src/main/infrastructure/database/seedRunner';
import type { SqlScriptFile, SqlScriptSource } from '../../../../../src/main/infrastructure/database/sqlScript';

class InMemoryScriptSource implements SqlScriptSource {
  constructor(private readonly files: readonly SqlScriptFile[]) {}

  async list(): Promise<readonly SqlScriptFile[]> {
    return this.files;
  }
}

class InMemorySeedDatabase implements SeedDatabase {
  readonly executions: readonly string[][] = [];

  async execute(statements: readonly string[]): Promise<void> {
    (this.executions as string[][]).push([...statements]);
  }
}

describe('SeedRunner', () => {
  it('executa seeds em ordem e ignora arquivos sem comandos', async () => {
    const database = new InMemorySeedDatabase();
    const runner = new SeedRunner(
      new InMemoryScriptSource([
        { version: '002_roles.sql', sql: 'INSERT INTO roles(name) VALUES ("ADMIN");' },
        { version: '001_empty.sql', sql: '-- apenas comentário' },
        { version: '003_users.sql', sql: 'INSERT INTO users(name) VALUES ("Ana");' },
      ]),
      database,
    );

    const executed = await runner.run();

    expect(executed).toEqual(['002_roles.sql', '003_users.sql']);
    expect(database.executions).toEqual([
      ['INSERT INTO roles(name) VALUES ("ADMIN")'],
      ['INSERT INTO users(name) VALUES ("Ana")'],
    ]);
  });

  it('envolve falha com contexto do seed', async () => {
    const runner = new SeedRunner(
      new InMemoryScriptSource([{ version: '001_fail.sql', sql: 'INSERT INTO x VALUES (1);' }]),
      {
        async execute(): Promise<void> {
          throw new Error('falha simulada');
        },
      },
    );

    await expect(runner.run()).rejects.toBeInstanceOf(SeedError);
    await expect(runner.run()).rejects.toThrow(
      'Falha ao aplicar o seed "001_fail.sql": falha simulada',
    );
  });
});
