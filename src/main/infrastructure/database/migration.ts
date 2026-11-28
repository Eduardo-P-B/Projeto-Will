/** Registro de uma migration já aplicada (`schema_migrations`). */
export interface MigrationRecord {
  readonly version: string;
  readonly checksum: string;
}

/**
 * Porta de persistência do runner de migrations.
 *
 * A implementação MySQL (`MysqlMigrationDatabase`) é a única que conhece SQL; o runner
 * depende apenas desta interface e por isso é testável com um dublê em memória.
 */
export interface MigrationDatabase {
  /** Cria `schema_migrations` se ainda não existir. */
  ensureSchema(): Promise<void>;
  /** Lista as migrations já aplicadas, com o checksum gravado. */
  listApplied(): Promise<readonly MigrationRecord[]>;
  /** Executa os comandos e registra a versão em uma única transação. */
  apply(version: string, checksum: string, statements: readonly string[]): Promise<void>;
}

/** Resultado de uma execução do runner. */
export interface MigrationReport {
  readonly applied: readonly string[];
  readonly skipped: readonly string[];
}

/** Erro base do runner de migrations. */
export class MigrationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'MigrationError';
  }
}

/** O conteúdo de uma migration já aplicada foi alterado (checksum divergente). */
export class MigrationChecksumError extends MigrationError {
  constructor(readonly version: string) {
    super(
      `A migration "${version}" já foi aplicada com outro conteúdo (checksum divergente). ` +
        'Não edite uma migration já aplicada: crie uma nova migration com a correção.',
    );
    this.name = 'MigrationChecksumError';
  }
}

/** Falha ao executar o SQL de uma migration. */
export class MigrationExecutionError extends MigrationError {
  constructor(
    readonly version: string,
    cause: unknown,
  ) {
    const reason = cause instanceof Error ? cause.message : String(cause);

    super(`Falha ao aplicar a migration "${version}": ${reason}`, { cause });
    this.name = 'MigrationExecutionError';
  }
}
