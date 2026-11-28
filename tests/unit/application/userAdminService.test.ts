import { describe, expect, it } from 'vitest';
import { UserAdminService } from '../../../src/main/application/services/users/UserAdminService';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/main/domain/errors';
import type { PasswordHasher } from '../../../src/main/domain/auth';
import type {
  CreateUserRecord,
  PagedQuery,
  PagedResult,
  UpdateUserRecord,
  UserAdminRecord,
  UserAdminRepository,
} from '../../../src/main/domain/repositories/admin';

class FakeHasher implements PasswordHasher {
  async hash(plain: string): Promise<string> { return `hashed:${plain}`; }
  async verify(hash: string, plain: string): Promise<boolean> { return hash === `hashed:${plain}`; }
}

function makeUser(overrides: Partial<UserAdminRecord> = {}): UserAdminRecord {
  const now = new Date('2026-11-26T10:00:00.000Z');
  return {
    id: '1', roleId: '1', role: 'admin', name: 'Admin', email: 'admin@autoescola.local',
    passwordHash: 'hashed:Demo@123', isActive: true, lastLoginAt: null, deletedAt: null,
    createdAt: now, updatedAt: now, ...overrides,
  };
}

class InMemoryUserAdminRepo implements UserAdminRepository {
  items: UserAdminRecord[] = [];
  async list(query: PagedQuery): Promise<PagedResult<UserAdminRecord>> {
    const filtered = this.items.filter((u) => !u.deletedAt && (!query.search || u.name.includes(query.search) || u.email.includes(query.search)));
    return { items: filtered, page: query.page, pageSize: query.pageSize, total: filtered.length, totalPages: 1 };
  }
  async findById(id: string) { return this.items.find((u) => u.id === id && !u.deletedAt) ?? null; }
  async findByEmail(email: string) { return this.items.find((u) => u.email === email && !u.deletedAt) ?? null; }
  async create(input: CreateUserRecord) {
    const now = new Date('2026-11-26T10:00:00.000Z');
    const rec: UserAdminRecord = { id: String(this.items.length + 1), roleId: '1', ...input, lastLoginAt: null, deletedAt: null, createdAt: now, updatedAt: now };
    this.items.push(rec);
    return rec;
  }
  async update(input: UpdateUserRecord) {
    const idx = this.items.findIndex((u) => u.id === input.id && !u.deletedAt);
    if (idx < 0) return null;
    const cur = this.items[idx]!;
    const next: UserAdminRecord = { ...cur, ...input, role: input.role ?? cur.role, updatedAt: new Date('2026-11-26T11:00:00.000Z') };
    this.items[idx] = next;
    return next;
  }
  async softDelete(id: string) {
    const u = await this.findById(id);
    if (!u) return false;
    this.items = this.items.map((i) => i.id === id ? { ...i, deletedAt: new Date(), isActive: false } : i);
    return true;
  }
}

describe('UserAdminService', () => {
  it('cria usuário com senha hasheada e sem expor hash no DTO', async () => {
    const repo = new InMemoryUserAdminRepo();
    const service = new UserAdminService(repo, new FakeHasher());
    const dto = await service.create({ role: 'admin', name: 'Admin', email: 'admin@autoescola.local', password: 'Senha@123', isActive: true });
    expect(dto.email).toBe('admin@autoescola.local');
    expect(dto).not.toHaveProperty('passwordHash');
    expect(repo.items[0]?.passwordHash).toBe('hashed:Senha@123');
  });

  it('rejeita email duplicado', async () => {
    const repo = new InMemoryUserAdminRepo();
    repo.items.push(makeUser());
    const service = new UserAdminService(repo, new FakeHasher());
    await expect(service.create({ role: 'student', name: 'Outro', email: 'admin@autoescola.local', password: 'Senha@123' }))
      .rejects.toBeInstanceOf(ConflictError);
  });

  it('rejeita senha curta', async () => {
    const repo = new InMemoryUserAdminRepo();
    const service = new UserAdminService(repo, new FakeHasher());
    await expect(service.create({ role: 'admin', name: 'A', email: 'a@b.com', password: '123' }))
      .rejects.toBeInstanceOf(ValidationError);
  });

  it('impede autoexclusão e autodesativação', async () => {
    const repo = new InMemoryUserAdminRepo();
    repo.items.push(makeUser({ id: '10' }));
    const service = new UserAdminService(repo, new FakeHasher());
    await expect(service.delete('10', '10')).rejects.toBeInstanceOf(ValidationError);
    await expect(service.update({ id: '10', isActive: false }, '10')).rejects.toBeInstanceOf(ValidationError);
  });

  it('retorna NOT_FOUND ao atualizar inexistente', async () => {
    const repo = new InMemoryUserAdminRepo();
    const service = new UserAdminService(repo, new FakeHasher());
    await expect(service.update({ id: '99', name: 'X' }, '1')).rejects.toBeInstanceOf(NotFoundError);
  });
});

