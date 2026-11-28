import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  SqlScriptSourceError,
  sortScriptFiles,
  type SqlScriptFile,
  type SqlScriptSource,
} from './sqlScript';

/** Lê scripts `.sql` de uma pasta, ordenados por nome de arquivo. */
export class FileSqlScriptSource implements SqlScriptSource {
  constructor(private readonly directory: string) {}

  async list(): Promise<readonly SqlScriptFile[]> {
    let entries: string[];

    try {
      entries = await readdir(this.directory);
    } catch (error) {
      throw new SqlScriptSourceError(
        `Não foi possível ler a pasta "${this.directory}". Verifique se ela existe.`,
        { cause: error },
      );
    }

    const fileNames = entries.filter((name) => name.toLowerCase().endsWith('.sql'));
    const files: SqlScriptFile[] = [];

    for (const fileName of fileNames) {
      const sql = await readFile(path.join(this.directory, fileName), 'utf8');
      files.push({ version: fileName, sql });
    }

    return sortScriptFiles(files);
  }
}
