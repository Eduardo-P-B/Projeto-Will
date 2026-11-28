import { describe, expect, it, vi } from 'vitest';
import { AuthService, UnauthenticatedError } from '../../../src/main/application/services/auth/AuthService';
import { InMemorySessionStore } from '../../../src/main/infrastructure/security/inMemorySessionStore';
import type { AuthenticatedUserRecord, PasswordHasher, UserAuthRepository } from '../../../src/main/domain/auth';

class FakeHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`;
  }
  async verify(hash: string, plain: string): Promise<boolean> {
    return hash === `hashed:${plain}`;
  }
}

function makeUser(overrides: Partial<AuthenticatedUserRecord> = {}): AuthenticatedUserRecord {
  return {
    id: '1',
    name: 'Administrador Demo',
    email: 'admin@autoescola.local',
    role: 'admin',
    passwordHash: 'hashed:Demo@123',
    isActive: true,
    deletedAt: null,
    ...overrides,
  };
}

describe('AuthService', () => {
  it('faz login com credenciais válidas e retorna SessionDto sem hash', async () => {
    const updateLastLoginAt = vi.fn(async () => undefined);
    const repo: UserAuthRepository = {
      findByEmail: vi.fn(async () => makeUser()),
      updateLastLoginAt,
    };
    const now = new Date('2026-11-26T10:00:00.000Z');
    const service = new AuthService(repo, new FakeHasher(), new InMemorySessionStore({ now: () => now }), () => now);

    const result = await service.login({ email: 'ADMIN@AUTOESCOLA.LOCAL', password: 'Demo@123' });

    expect(result).toMatchObject({
      userId: '1',
      name: 'Administrador Demo',
      role: 'admin',
    });
    expect(result).not.toHaveProperty('passwordHash');
    expect(updateLastLoginAt).toHaveBeenCalledWith('1', now);
  });

  it('retorna erro neutro para credenciais inválidas', async () => {
    const repo: UserAuthRepository = {
      findByEmail: vi.fn(async () => makeUser()),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const service = new AuthService(repo, new FakeHasher(), new InMemorySessionStore());

    await expect(service.login({ email: 'admin@autoescola.local', password: 'errada' })).rejects.toMatchObject({
      name: 'UnauthenticatedError',
      authCode: 'UNAUTHENTICATED',
      message: 'E-mail ou senha inválidos.',
    } satisfies Partial<UnauthenticatedError>);
  });

  it('retorna erro neutro quando e-mail não existe', async () => {
    const repo: UserAuthRepository = {
      findByEmail: vi.fn(async () => null),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const service = new AuthService(repo, new FakeHasher(), new InMemorySessionStore());
    await expect(service.login({ email: 'naoexiste@autoescola.local', password: 'x' })).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });

  it('logout exige sessão autenticada e limpa sessão', async () => {
    const repo: UserAuthRepository = {
      findByEmail: vi.fn(async () => makeUser()),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const service = new AuthService(repo, new FakeHasher(), new InMemorySessionStore());
    await expect(service.logout()).rejects.toBeInstanceOf(UnauthenticatedError);

    await service.login({ email: 'admin@autoescola.local', password: 'Demo@123' });
    await expect(service.logout()).resolves.toBeUndefined();
    await expect(service.session()).resolves.toBeNull();
  });

  it('session retorna null sem sessão e SessionDto com sessão', async () => {
    const repo: UserAuthRepository = {
      findByEmail: vi.fn(async () => makeUser()),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const service = new AuthService(repo, new FakeHasher(), new InMemorySessionStore());
    await expect(service.session()).resolves.toBeNull();
    await service.login({ email: 'admin@autoescola.local', password: 'Demo@123' });
    await expect(service.session()).resolves.toMatchObject({ role: 'admin', userId: '1' });
  });
});
