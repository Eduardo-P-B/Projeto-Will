import { describe, expect, it } from 'vitest';
import { InstructorAdminService } from '../../../src/main/application/services/instructors/InstructorAdminService';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/main/domain/errors';
import type {
  CreateInstructorRecord,
  InstructorAdminRecord,
  InstructorAdminRepository,
  PagedQuery,
  PagedResult,
  UpdateInstructorRecord,
} from '../../../src/main/domain/repositories/admin';

function makeInstructor(overrides: Partial<InstructorAdminRecord> = {}): InstructorAdminRecord {
  const now = new Date('2026-11-26T10:00:00.000Z');
  return {
    id: '1', userId: '10', fullName: 'Instrutor Teste', cpf: '52998224725', cnhNumber: '12345678901',
    cnhCategory: 'B', hireDate: null, phone: null, isActive: true, categoryIds: ['1'],
    deletedAt: null, createdAt: now, updatedAt: now, ...overrides,
  };
}

class InMemoryInstructorRepo implements InstructorAdminRepository {
  items: InstructorAdminRecord[] = [];
  categories = new Set(['1', '2']);
  async list(query: PagedQuery): Promise<PagedResult<InstructorAdminRecord>> {
    const filtered = this.items.filter((i) => !i.deletedAt);
    return { items: filtered, page: query.page, pageSize: query.pageSize, total: filtered.length, totalPages: 1 };
  }
  async findById(id: string) { return this.items.find((i) => i.id === id && !i.deletedAt) ?? null; }
  async findByCpf(cpf: string) { return this.items.find((i) => i.cpf === cpf && !i.deletedAt) ?? null; }
  async findByCnhNumber(cnh: string) { return this.items.find((i) => i.cnhNumber === cnh && !i.deletedAt) ?? null; }
  async create(input: CreateInstructorRecord) {
    const now = new Date('2026-11-26T10:00:00.000Z');
    const rec: InstructorAdminRecord = { id: String(this.items.length + 1), ...input, deletedAt: null, createdAt: now, updatedAt: now };
    this.items.push(rec); return rec;
  }
  async update(input: UpdateInstructorRecord) {
    const idx = this.items.findIndex((i) => i.id === input.id && !i.deletedAt);
    if (idx < 0) return null;
    const cur = this.items[idx]!;
    const next = { ...cur, ...input, categoryIds: input.categoryIds ?? cur.categoryIds, updatedAt: new Date('2026-11-26T11:00:00.000Z') } as InstructorAdminRecord;
    this.items[idx] = next; return next;
  }
  async softDelete(id: string) {
    const i = await this.findById(id);
    if (!i) return false;
    this.items = this.items.map((it) => it.id === id ? { ...it, deletedAt: new Date(), isActive: false } : it);
    return true;
  }
  async findExistingCategoryIds(categoryIds: readonly string[]) { return categoryIds.filter((id) => this.categories.has(id)); }
}

describe('InstructorAdminService', () => {
  it('cria instrutor, normaliza CPF e vincula categorias', async () => {
    const repo = new InMemoryInstructorRepo();
    const service = new InstructorAdminService(repo);
    const dto = await service.create({
      userId: '10', fullName: 'Instrutor', cpf: '529.982.247-25', cnhNumber: '12345678901',
      cnhCategory: 'ab', categoryIds: ['1', '2'], isActive: true,
    });
    expect(dto.cpf).toBe('52998224725');
    expect(dto.cnhCategory).toBe('AB');
    expect(dto.categoryIds).toEqual(['1', '2']);
  });

  it('rejeita CPF, CNH duplicados e categoria inexistente', async () => {
    const repo = new InMemoryInstructorRepo();
    repo.items.push(makeInstructor());
    const service = new InstructorAdminService(repo);
    await expect(service.create({ userId: '11', fullName: 'X', cpf: '52998224725', cnhNumber: '99999999999', cnhCategory: 'B', categoryIds: ['1'] }))
      .rejects.toBeInstanceOf(ConflictError);
    await expect(service.create({ userId: '11', fullName: 'X', cpf: '39053344705', cnhNumber: '12345678901', cnhCategory: 'B', categoryIds: ['1'] }))
      .rejects.toBeInstanceOf(ConflictError);
    await expect(service.create({ userId: '11', fullName: 'X', cpf: '39053344705', cnhNumber: '99999999999', cnhCategory: 'B', categoryIds: ['999'] }))
      .rejects.toBeInstanceOf(ValidationError);
  });

  it('atualiza, valida e faz soft delete', async () => {
    const repo = new InMemoryInstructorRepo();
    repo.items.push(makeInstructor());
    const service = new InstructorAdminService(repo);
    const updated = await service.update({ id: '1', fullName: 'Novo Nome', categoryIds: ['2'] });
    expect(updated.fullName).toBe('Novo Nome');
    expect(updated.categoryIds).toEqual(['2']);
    await service.delete('1');
    await expect(service.getById('1')).rejects.toBeInstanceOf(NotFoundError);
  });
});
