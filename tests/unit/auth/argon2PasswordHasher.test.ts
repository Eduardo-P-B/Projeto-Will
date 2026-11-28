import { describe, expect, it } from 'vitest';
import { Argon2PasswordHasher } from '../../../src/main/infrastructure/security/argon2PasswordHasher';

describe('Argon2PasswordHasher', () => {
  it('gera hash PHC diferente do texto puro e verifica corretamente', async () => {
    const hasher = new Argon2PasswordHasher();
    const hash = await hasher.hash('Senha@123');

    expect(hash).not.toContain('Senha@123');
    expect(hash.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
    await expect(hasher.verify(hash, 'Senha@123')).resolves.toBe(true);
    await expect(hasher.verify(hash, 'senha-errada')).resolves.toBe(false);
  });

  it('aceita salt fixo para seeds reproduzíveis', async () => {
    const hasher = new Argon2PasswordHasher();
    const salt = Buffer.from('autoescola-demo1', 'utf8');

    const first = await hasher.hashWithSalt('Demo@123', salt);
    const second = await hasher.hashWithSalt('Demo@123', salt);

    expect(first).toBe(second);
    await expect(hasher.verify(first, 'Demo@123')).resolves.toBe(true);
  });

  it('retorna false para hash inválido sem lançar', async () => {
    const hasher = new Argon2PasswordHasher();
    await expect(hasher.verify('hash-invalido', 'Senha@123')).resolves.toBe(false);
    await expect(hasher.verify('$argon2id$quebrado', 'Senha@123')).resolves.toBe(false);
  });

  it('normaliza a senha antes de derivar o hash', async () => {
    const hasher = new Argon2PasswordHasher();
    const salt = Buffer.from('autoescola-demo1', 'utf8');

    const hash = await hasher.hashWithSalt('u\u0308', salt);
    await expect(hasher.verify(hash, '\u00fc')).resolves.toBe(true);
  });
});
