import { createHash } from 'node:crypto';
import {
  MigrationChecksumError,
  MigrationExecutionError,
  type MigrationDatabase,
  type MigrationReport,
} from './migration';
import {
  SqlScriptSplitter,
  sortScriptFiles,
  type SqlScriptSource,
} from './sqlScript';

/**
 * Runner de migrations (ADR-002).
 *
 * Regras:
 * - lê os arquivos em ordem lexicográfica;
 * - calcula SHA-256 do conteúdo e compara com o registrado;
 * - não reaplica migration já aplicada;
 * - checksum divergente interrompe a execução com erro em pt-BR;
 * - cada migration é aplicada em transação pela porta `MigrationDatabase`.
 */
export class MigrationRunner {
  constructor(
    private readonly source: SqlScriptSource,
    private readonly database: MigrationDatabase,
  ) {}

  async run(): Promise<MigrationReport> {
    await this.database.ensureSchema();

    const appliedVersions = new Map(
      (await this.database.listApplied()).map((record) => [record.version, record.checksum]),
    );
    const files = sortScriptFiles(await this.source.list());
    const applied: string[] = [];
    const skipped: string[] = [];

    for (const file of files) {
      const checksum = MigrationRunner.checksumOf(file.sql);
      const previousChecksum = appliedVersions.get(file.version);

      if (previousChecksum !== undefined) {
        if (previousChecksum !== checksum) {
          throw new MigrationChecksumError(file.version);
        }

        skipped.push(file.version);
        continue;
      }

      const statements = SqlScriptSplitter.split(file.sql);

      if (statements.length === 0) {
        throw new MigrationExecutionError(file.version, 'o arquivo não contém comandos SQL');
      }

      try {
        await this.database.apply(file.version, checksum, statements);
      } catch (error) {
        throw new MigrationExecutionError(file.version, error);
      }

      applied.push(file.version);
    }

    return { applied, skipped };
  }

  /** SHA-256 hexadecimal do conteúdo bruto do arquivo. */
  static checksumOf(sql: string): string {
    return createHash('sha256').update(sql, 'utf8').digest('hex');
  }
}
