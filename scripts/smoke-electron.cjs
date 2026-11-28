/**
 * Smoke test de runtime do Electron.
 *
 * Objetivo: validar o que o Vitest (Node/OpenSSL) não consegue validar — que o
 * Argon2id e o login real funcionam dentro do Electron (BoringSSL, sem Argon2 nativo).
 *
 * Execução: `npm run smoke` (faz build antes).
 * Sai com código 0 quando o hash/verify e o login demo funcionam; 1 caso contrário.
 */
const { app } = require('electron');
const { createPool } = require('mysql2/promise');
const { Container } = require('../dist/main/bootstrap/container.js');
const { EnvironmentConfig } = require('../dist/main/infrastructure/config/env.js');
const { Argon2PasswordHasher } = require('../dist/main/infrastructure/security/argon2PasswordHasher.js');

async function run() {
  const config = EnvironmentConfig.load();
  const pool = createPool({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    database: config.database,
    waitForConnections: true,
    connectionLimit: 2,
    charset: 'utf8mb4',
    timezone: 'Z',
  });

  try {
    const hasher = new Argon2PasswordHasher();

    const hash = await hasher.hash('Smoke@123');
    if (!hash.startsWith('$argon2id$')) {
      throw new Error(`Formato de hash inesperado: ${hash.slice(0, 24)}...`);
    }
    if (!(await hasher.verify(hash, 'Smoke@123'))) {
      throw new Error('Argon2id: verify() rejeitou a senha correta.');
    }
    if (await hasher.verify(hash, 'senha-errada')) {
      throw new Error('Argon2id: verify() aceitou uma senha incorreta.');
    }

    const container = Container.create(
      { name: 'Autoescola Smoke', version: '0.0.0', isPackaged: false },
      { pool },
    );

    const session = await container.authService.login({
      email: 'admin@autoescola.local',
      password: 'Demo@123',
    });

    if (session.role !== 'admin') {
      throw new Error(`Perfil inesperado no login demo: ${session.role}`);
    }

    console.log(
      `[smoke] OK — Argon2id e login de ${session.name} (${session.role}) funcionam no Electron.`,
    );
  } finally {
    await pool.end();
  }
}

app.whenReady().then(async () => {
  let exitCode = 0;

  try {
    await run();
  } catch (error) {
    console.error('[smoke] FALHOU:', error instanceof Error ? error.message : error);
    exitCode = 1;
  } finally {
    app.exit(exitCode);
  }
});
