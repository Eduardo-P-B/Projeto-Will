import { describe, expect, it } from 'vitest';
import { SqlScriptSplitter, sortScriptFiles } from '../../../../../src/main/infrastructure/database/sqlScript';

describe('sortScriptFiles', () => {
  it('ordena por nome de arquivo em ordem lexicográfica', () => {
    const files = [
      { version: '010_second.sql', sql: 'SELECT 2;' },
      { version: '002_first.sql', sql: 'SELECT 1;' },
      { version: '001_init.sql', sql: 'SELECT 0;' },
    ];

    const sorted = sortScriptFiles(files);

    expect(sorted.map((file) => file.version)).toEqual([
      '001_init.sql',
      '002_first.sql',
      '010_second.sql',
    ]);
    expect(files.map((file) => file.version)).toEqual([
      '010_second.sql',
      '002_first.sql',
      '001_init.sql',
    ]);
  });
});

describe('SqlScriptSplitter', () => {
  it('divide comandos simples ignorando comentários e espaços', () => {
    const sql = `
      -- comentário
      CREATE TABLE example (id INT);
      INSERT INTO example (id) VALUES (1); # outro comentário
      /* bloco
         de comentário */
      UPDATE example SET id = 2;
    `;

    expect(SqlScriptSplitter.split(sql)).toEqual([
      'CREATE TABLE example (id INT)',
      'INSERT INTO example (id) VALUES (1)',
      'UPDATE example SET id = 2',
    ]);
  });

  it('preserva ponto e vírgula dentro de aspas', () => {
    const sql = `
      INSERT INTO messages (body) VALUES ('texto; com; ponto e vírgula');
      INSERT INTO messages (body) VALUES ("aspas \\"duplas\\"; ok");
      INSERT INTO identifiers (name) VALUES (\`col;name\`);
    `;

    expect(SqlScriptSplitter.split(sql)).toEqual([
      "INSERT INTO messages (body) VALUES ('texto; com; ponto e vírgula')",
      'INSERT INTO messages (body) VALUES ("aspas \\"duplas\\"; ok")',
      'INSERT INTO identifiers (name) VALUES (`col;name`)',
    ]);
  });
});
