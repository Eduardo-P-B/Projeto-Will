import { randomBytes } from 'node:crypto';
import { argon2id, argon2Verify } from 'hash-wasm';
import type { PasswordHasher } from '../../domain/auth';

/**
 * Parâmetros Argon2id (ADR-003): 19 MB, 2 passadas, 1 thread, saída de 32 bytes.
 * Devem permanecer iguais aos usados na geração dos hashes de seed.
 */
export const ARGON2_PARAMS = {
  parallelism: 1,
  iterations: 2,
  memorySize: 19_456,
  hashLength: 32,
} as const;

const SALT_BYTES = 16;
const MIN_SALT_BYTES = 8;
const PHC_PREFIX = '$argon2id$';

/**
 * Hash de senha Argon2id usando `hash-wasm` (WASM).
 *
 * O `node:crypto` do Electron é compilado com BoringSSL e **não** implementa Argon2,
 * então a implementação anterior falhava silenciosamente dentro do app. O `hash-wasm`
 * roda a mesma primitiva em WebAssembly e funciona tanto no Node quanto no Electron,
 * produzindo o formato PHC padrão (`$argon2id$v=19$m=...`).
 */
export class Argon2PasswordHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return this.hashWithSalt(plain, randomBytes(SALT_BYTES));
  }

  /**
   * Gera o hash com um salt explícito. Usado por seeds/scripts para manter o arquivo
   * SQL reproduzível; no fluxo normal prefira `hash()` (salt aleatório por usuário).
   */
  async hashWithSalt(plain: string, salt: Uint8Array): Promise<string> {
    this.assertPassword(plain);

    if (salt.length < MIN_SALT_BYTES) {
      throw new Error('Salt de senha inválido.');
    }

    const encoded = await argon2id({
      password: plain.normalize('NFKC'),
      salt,
      ...ARGON2_PARAMS,
      outputType: 'encoded',
    });

    if (typeof encoded !== 'string') {
      throw new Error('Falha ao gerar o hash de senha.');
    }

    return encoded;
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    if (typeof hash !== 'string' || !hash.startsWith(PHC_PREFIX)) return false;
    if (typeof plain !== 'string' || plain.length === 0) return false;

    try {
      return await argon2Verify({ password: plain.normalize('NFKC'), hash });
    } catch {
      // Hash corrompido ou de outro algoritmo: nega o acesso sem vazar detalhes.
      return false;
    }
  }

  private assertPassword(plain: string): void {
    if (typeof plain !== 'string' || plain.length === 0) {
      throw new Error('Senha inválida.');
    }
  }
}
