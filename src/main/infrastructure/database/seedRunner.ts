import { SqlScriptSplitter, sortScriptFiles, type SqlScriptSource } from './sqlScript';

/** Porta de execução de seeds (transação única por arquivo). */
export interface SeedDatabase {
  execute(statements: readonly string[]): Promise<void>;
}

/** Falha ao aplicar um seed. */
export class SeedError extends Error {
  constructor(
    readonly version: string,
    cause: unknown,
  ) {
    const reason = cause instanceof Error ? cause.message : String(cause);

    super(`Falha ao aplicar o seed "${version}": ${reason}`, { cause });
    this.name = 'SeedError';
  }
}

/**
 * Runner de seeds (ADR-002).
 *
 * Seeds são idempotentes (`INSERT ... ON DUPLICATE KEY UPDATE`), portanto não são
 * registrados em tabela de controle: cada execução reaplica os arquivos na ordem.
 */
export class SeedRunner {
  constructor(
    private readonly source: SqlScriptSource,
    private readonly database: SeedDatabase,
  ) {}

  async run(): Promise<readonly string[]> {
    const files = sortScriptFiles(await this.source.list());
    const executed: string[] = [];

    for (const file of files) {
      const statements = SqlScriptSplitter.split(file.sql);

      if (statements.length === 0) {
        continue;
      }

      try {
        await this.database.execute(statements);
      } catch (error) {
        throw new SeedError(file.version, error);
      }

      executed.push(file.version);
    }

    return executed;
  }
}
