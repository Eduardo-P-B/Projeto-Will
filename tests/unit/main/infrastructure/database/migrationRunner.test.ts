import { describe, expect, it } from 'vitest';
import { MigrationChecksumError, type MigrationDatabase, type MigrationRecord } from '../../../../../src/main/infrastructure/database/migration';
import { MigrationRunner } from '../../../../../src/main/infrastructure/database/migrationRunner';
import type { SqlScriptFile, SqlScriptSource } from '../../../../../src/main/infrastructure/database/sqlScript';

class InMemoryScriptSource implements SqlScriptSource {
  constructor(private readonly files: readonly SqlScriptFile[]) {}

  async list(): Promise<readonly SqlScriptFile[]> {
    return this.files;
  }
}

class InMemoryMigrationDatabase implements MigrationDatabase {
  readonly appliedStatements: string[] = [];
  readonly records: MigrationRecord[] = [];
  ensureSchemaCalls = 0;

  constructor(initialRecords: readonly MigrationRecord[] = []) {
    this.records.push(...initialRecords);
  }

  async ensureSchema(): Promise<void> {
    this.ensureSchemaCalls += 1;
  }

  async listApplied(): Promise<readonly MigrationRecord[]> {
    return [...this.records];
  }

  async apply(version: string, checksum: string, statements: readonly string[]): Promise<void> {
    this.appliedStatements.push(...statements);
    this.records.push({ version, checksum });
  }
}

describe('MigrationRunner', () => {
  it('aplica migrations novas em ordem e ignora já aplicadas com mesmo checksum', async () => {
    const firstFile = { version: '001_first.sql', sql: 'CREATE TABLE a (id INT);' };
    const secondFile = { version: '002_second.sql', sql: 'CREATE TABLE b (id INT);' };
    const files = [secondFile, firstFile];
    const database = new InMemoryMigrationDatabase([
      { version: firstFile.version, checksum: MigrationRunner.checksumOf(firstFile.sql) },
    ]);
    const runner = new MigrationRunner(new InMemoryScriptSource(files), database);

    const report = await runner.run();

    expect(database.ensureSchemaCalls).toBe(1);
    expect(report).toEqual({ applied: ['002_second.sql'], skipped: ['001_first.sql'] });
    expect(database.appliedStatements).toEqual(['CREATE TABLE b (id INT)']);
  });

  it('falha com erro claro quando checksum diverge', async () => {
    const files = [{ version: '001_first.sql', sql: 'CREATE TABLE a (id INT);' }];
    const database = new InMemoryMigrationDatabase([{ version: '001_first.sql', checksum: 'checksum-antigo' }]);
    const runner = new MigrationRunner(new InMemoryScriptSource(files), database);

    await expect(runner.run()).rejects.toBeInstanceOf(MigrationChecksumError);
    await expect(runner.run()).rejects.toThrow(
      'A migration "001_first.sql" já foi aplicada com outro conteúdo (checksum divergente).',
    );
  });
});
