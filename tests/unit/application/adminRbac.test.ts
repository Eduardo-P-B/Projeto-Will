import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../src/main/application/services/auth/AuthService';
import { InMemorySessionStore } from '../../../src/main/infrastructure/security/inMemorySessionStore';
import { withIpcGuard } from '../../../src/main/presentation/ipc/authGuard';
import { ok } from '../../../src/shared/result';
import type { PasswordHasher, UserAuthRepository } from '../../../src/main/domain/auth';

class FakeHasher implements PasswordHasher {
  async hash(plain: string) { return `hashed:${plain}`; }
  async verify(hash: string, plain: string) { return hash === `hashed:${plain}`; }
}

describe('RBAC admin users/students', () => {
  it('bloqueia não-admin em handler protegido', async () => {
    const authRepo: UserAuthRepository = {
      findByEmail: vi.fn(async () => ({
        id: '4', name: 'Aluno', email: 'aluno@autoescola.local', role: 'student' as const,
        passwordHash: 'hashed:Demo@123', isActive: true, deletedAt: null,
      })),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const auth = new AuthService(authRepo, new FakeHasher(), new InMemorySessionStore());
    await auth.login({ email: 'aluno@autoescola.local', password: 'Demo@123' });
    const handler = withIpcGuard(auth, { roles: ['admin'] }, async () => ok([]));
    await expect(handler({} as never, undefined)).resolves.toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
  });

  it('permite admin em handler protegido', async () => {
    const authRepo: UserAuthRepository = {
      findByEmail: vi.fn(async () => ({
        id: '1', name: 'Admin', email: 'admin@autoescola.local', role: 'admin' as const,
        passwordHash: 'hashed:Demo@123', isActive: true, deletedAt: null,
      })),
      updateLastLoginAt: vi.fn(async () => undefined),
    };
    const auth = new AuthService(authRepo, new FakeHasher(), new InMemorySessionStore());
    await auth.login({ email: 'admin@autoescola.local', password: 'Demo@123' });
    const handler = withIpcGuard(auth, { roles: ['admin'] }, async () => ok({ ok: true }));
    await expect(handler({} as never, undefined)).resolves.toEqual({ ok: true, data: { ok: true } });
  });
});


