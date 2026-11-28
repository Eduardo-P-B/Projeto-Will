/** Um arquivo SQL versionado (migration ou seed). */
export interface SqlScriptFile {
  /** Nome do arquivo, usado como versão (ex.: `001_create_roles.sql`). */
  readonly version: string;
  readonly sql: string;
}

/** Fonte de scripts SQL (pasta de migrations ou de seeds). */
export interface SqlScriptSource {
  list(): Promise<readonly SqlScriptFile[]>;
}

/** Falha ao ler a pasta de scripts. */
export class SqlScriptSourceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'SqlScriptSourceError';
  }
}

/** Ordena scripts por nome de arquivo em ordem lexicográfica (ASCII), como manda o ADR-002. */
export function sortScriptFiles(files: readonly SqlScriptFile[]): readonly SqlScriptFile[] {
  return [...files].sort((left, right) => {
    if (left.version < right.version) {
      return -1;
    }

    if (left.version > right.version) {
      return 1;
    }

    return 0;
  });
}

/**
 * Divide um script SQL em comandos individuais.
 *
 * Necessário porque o pool usa `multipleStatements: false` (proteção contra injeção).
 * O divisor respeita aspas simples/duplas/backtick, escapes e comentários `--`, `#` e
 * `/* *\/`. Comandos com `DELIMITER` (procedures/triggers) não são suportados — se
 * forem necessários, o arquivo deve ser tratado como caso especial.
 */
export class SqlScriptSplitter {
  static split(script: string): readonly string[] {
    const statements: string[] = [];
    let current = '';
    let mode: 'plain' | 'single' | 'double' | 'backtick' | 'lineComment' | 'blockComment' = 'plain';

    for (let index = 0; index < script.length; index += 1) {
      const char = script.charAt(index);
      const next = script.charAt(index + 1);

      switch (mode) {
        case 'lineComment': {
          if (char === '\n') {
            mode = 'plain';
            current += char;
          }

          continue;
        }

        case 'blockComment': {
          if (char === '*' && next === '/') {
            mode = 'plain';
            index += 1;
          }

          continue;
        }

        case 'single': {
          current += char;

          if (char === '\\' && next !== '') {
            current += next;
            index += 1;
            continue;
          }

          if (char === "'") {
            if (next === "'") {
              current += next;
              index += 1;
            } else {
              mode = 'plain';
            }
          }

          continue;
        }

        case 'double': {
          current += char;

          if (char === '\\' && next !== '') {
            current += next;
            index += 1;
            continue;
          }

          if (char === '"') {
            if (next === '"') {
              current += next;
              index += 1;
            } else {
              mode = 'plain';
            }
          }

          continue;
        }

        case 'backtick': {
          current += char;

          if (char === '`') {
            if (next === '`') {
              current += next;
              index += 1;
            } else {
              mode = 'plain';
            }
          }

          continue;
        }

        default: {
          break;
        }
      }

      if (char === '-' && next === '-') {
        mode = 'lineComment';
        index += 1;
        continue;
      }

      if (char === '#') {
        mode = 'lineComment';
        continue;
      }

      if (char === '/' && next === '*') {
        mode = 'blockComment';
        index += 1;
        continue;
      }

      if (char === "'") {
        mode = 'single';
        current += char;
        continue;
      }

      if (char === '"') {
        mode = 'double';
        current += char;
        continue;
      }

      if (char === '`') {
        mode = 'backtick';
        current += char;
        continue;
      }

      if (char === ';') {
        const statement = current.trim();

        if (statement !== '') {
          statements.push(statement);
        }

        current = '';
        continue;
      }

      current += char;
    }

    const tail = current.trim();

    if (tail !== '') {
      statements.push(tail);
    }

    return statements;
  }
}
