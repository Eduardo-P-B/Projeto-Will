import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../src/main/application/services/auth/AuthService';
import { InMemorySessionStore } from '../../../src/main/infrastructure/security/inMemorySessionStore';
import { withIpcGuard } from '../../../src/main/presentation/ipc/authGuard';
import { ok } from '../../../src/shared/result';
import type { PasswordHasher, UserAuthRepository } from '../../../src/main/domain/auth';

class FakeHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> { return `hashed:${plain}`; }
  async verify(hash: string, plain: string): Promise<boolean> { return hash === `hashed:${plain}`; }
}

describe('withIpcGuard RBAC', () => {
  it('bloqueia canal admin-only para perfil student', async () => {
    const repo: UserAuthRepository = {
      findByEmail: vi.fn(async () => ({
        id: '4', name: 'Aluno Ana Demo', email: 'aluno.ana@autoescola.local', role: 'student' as const,
        passwordHash: 'hashed:Demo@123', isActive: true, deletedAt: null,
      })),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const auth = new AuthService(repo, new FakeHasher(), new InMemorySessionStore());
    await auth.login({ email: 'aluno.ana@autoescola.local', password: 'Demo@123' });

    const handler = withIpcGuard(auth, { roles: ['admin'] }, async () => ok({ pong: true as const }));
    await expect(handler({} as never, undefined)).resolves.toEqual({
      ok: false,
      error: { code: 'FORBIDDEN', message: 'Você não tem permissão para realizar esta ação.' },
    });
  });

  it('permite canal admin-only para admin autenticado', async () => {
    const repo: UserAuthRepository = {
      findByEmail: vi.fn(async () => ({
        id: '1', name: 'Administrador Demo', email: 'admin@autoescola.local', role: 'admin' as const,
        passwordHash: 'hashed:Demo@123', isActive: true, deletedAt: null,
      })),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const auth = new AuthService(repo, new FakeHasher(), new InMemorySessionStore());
    await auth.login({ email: 'admin@autoescola.local', password: 'Demo@123' });

    const handler = withIpcGuard(auth, { roles: ['admin'] }, async () => ok({ pong: true as const }));
    await expect(handler({} as never, undefined)).resolves.toEqual({ ok: true, data: { pong: true } });
  });
});
