import { Argon2PasswordHasher } from '../src/main/infrastructure/security/argon2PasswordHasher';

/**
 * Gera um hash Argon2id no formato PHC para uso em seeds/administração.
 *
 * Uso:
 *   npm run db:hash -- "Senha@123"
 *   npm run db:hash -- "Demo@123" "autoescola-demo1"   # salt fixo (seeds reproduzíveis)
 */
async function main(): Promise<void> {
  const password = process.argv[2];
  const saltArg = process.argv[3];

  if (!password) {
    console.error('Uso: npm run db:hash -- "<senha>" ["<salt-fixo>"]');
    process.exitCode = 1;
    return;
  }

  const hasher = new Argon2PasswordHasher();
  const hash = saltArg
    ? await hasher.hashWithSalt(password, Buffer.from(saltArg, 'utf8'))
    : await hasher.hash(password);

  console.log(hash);
}

void main();
