import { describe, expect, it } from 'vitest';
import { CategoryAdminService } from '../../../src/main/application/services/categories/CategoryAdminService';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/main/domain/errors';
import type {
  CategoryAdminRecord,
  CategoryAdminRepository,
  CreateCategoryRecord,
  UpdateCategoryRecord,
} from '../../../src/main/domain/repositories/categories';
import type { CategoryUpdateInputDto } from '../../../src/shared/dto';

function makeCategory(overrides: Partial<CategoryAdminRecord> = {}): CategoryAdminRecord {
  const now = new Date('2026-11-27T10:00:00.000Z');
  return {
    id: '1',
    code: 'B',
    name: 'Categoria B',
    description: 'Automóveis de passeio',
    isActive: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

class InMemoryCategoryRepo implements CategoryAdminRepository {
  items: CategoryAdminRecord[] = [];
  deactivateCalls = 0;

  async list(): Promise<readonly CategoryAdminRecord[]> {
    return [...this.items].sort((a, b) => a.code.localeCompare(b.code));
  }

  async findById(id: string): Promise<CategoryAdminRecord | null> {
    return this.items.find((item) => item.id === id) ?? null;
  }

  async findByCode(code: string): Promise<CategoryAdminRecord | null> {
    return this.items.find((item) => item.code === code) ?? null;
  }

  async create(input: CreateCategoryRecord): Promise<CategoryAdminRecord> {
    const now = new Date('2026-11-27T10:00:00.000Z');
    const record: CategoryAdminRecord = {
      id: String(this.items.length + 1),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.items.push(record);
    return record;
  }

  async update(input: UpdateCategoryRecord): Promise<CategoryAdminRecord | null> {
    const index = this.items.findIndex((item) => item.id === input.id);
    if (index < 0) return null;
    const current = this.items[index]!;
    const next: CategoryAdminRecord = {
      ...current,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date('2026-11-27T11:00:00.000Z'),
    };
    this.items[index] = next;
    return next;
  }

  async deactivate(id: string): Promise<CategoryAdminRecord | null> {
    this.deactivateCalls += 1;
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) return null;
    const next: CategoryAdminRecord = { ...this.items[index]!, isActive: false };
    this.items[index] = next;
    return next;
  }
}

describe('CategoryAdminService', () => {
  it('cria categoria normalizando o código e ativando por padrão', async () => {
    const repo = new InMemoryCategoryRepo();
    const service = new CategoryAdminService(repo);

    const dto = await service.create({ code: ' ab ', name: 'Categoria AB' });

    expect(dto.code).toBe('AB');
    expect(dto.isActive).toBe(true);
    expect(dto.description).toBeNull();
    expect(repo.items).toHaveLength(1);
  });

  it('rejeita código inválido fora do enum CategoryCode', async () => {
    const service = new CategoryAdminService(new InMemoryCategoryRepo());
    await expect(service.create({ code: 'Z', name: 'Categoria Z' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(service.create({ code: '', name: 'Sem código' })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it('rejeita código duplicado com CONFLICT', async () => {
    const repo = new InMemoryCategoryRepo();
    repo.items.push(makeCategory());
    const service = new CategoryAdminService(repo);

    await expect(service.create({ code: 'B', name: 'Categoria B duplicada' })).rejects.toBeInstanceOf(
      ConflictError,
    );
  });

  it('desativa categoria de forma idempotente', async () => {
    const repo = new InMemoryCategoryRepo();
    repo.items.push(makeCategory());
    const service = new CategoryAdminService(repo);

    await service.deactivate('1');
    await service.deactivate('1');

    expect(repo.items[0]!.isActive).toBe(false);
    expect(repo.deactivateCalls).toBe(1);
    await expect(service.list()).resolves.toHaveLength(1);
  });

  it('lista categorias ativas e inativas ordenadas por código', async () => {
    const repo = new InMemoryCategoryRepo();
    repo.items.push(makeCategory({ id: '1', code: 'C' }), makeCategory({ id: '2', code: 'A', isActive: false }));
    const service = new CategoryAdminService(repo);

    const list = await service.list();

    expect(list.map((item) => item.code)).toEqual(['A', 'C']);
    expect(list.map((item) => item.isActive)).toEqual([false, true]);
  });

  it('não permite alterar o código e exige ao menos um campo no update', async () => {
    const repo = new InMemoryCategoryRepo();
    repo.items.push(makeCategory());
    const service = new CategoryAdminService(repo);
    const payloadWithCode = { id: '1', code: 'A' } as unknown as CategoryUpdateInputDto;

    await expect(service.update(payloadWithCode)).rejects.toBeInstanceOf(ValidationError);
    await expect(service.update({ id: '1' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('atualiza nome e reativa categoria', async () => {
    const repo = new InMemoryCategoryRepo();
    repo.items.push(makeCategory({ isActive: false }));
    const service = new CategoryAdminService(repo);

    const dto = await service.update({ id: '1', name: 'Categoria B atualizada', isActive: true });

    expect(dto.name).toBe('Categoria B atualizada');
    expect(dto.isActive).toBe(true);
  });

  it('retorna NOT_FOUND para categoria inexistente', async () => {
    const service = new CategoryAdminService(new InMemoryCategoryRepo());
    await expect(service.update({ id: '99', name: 'X' })).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.deactivate('99')).rejects.toBeInstanceOf(NotFoundError);
  });
});
