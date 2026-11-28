import { describe, expect, it } from 'vitest';
import { StudentAdminService } from '../../../src/main/application/services/students/StudentAdminService';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/main/domain/errors';
import type {
  CreateStudentRecord,
  PagedQuery,
  PagedResult,
  StudentAdminRecord,
  StudentAdminRepository,
  UpdateStudentRecord,
} from '../../../src/main/domain/repositories/admin';

function makeStudent(overrides: Partial<StudentAdminRecord> = {}): StudentAdminRecord {
  const now = new Date('2026-11-26T10:00:00.000Z');
  return {
    id: '1', userId: null, fullName: 'Aluno Teste', cpf: '52998224725', birthDate: null,
    email: 'aluno@teste.com', phone: null, cep: null, street: null, number: null, complement: null,
    neighborhood: null, city: null, state: null, desiredCategoryId: null, status: 'active', notes: null,
    deletedAt: null, createdAt: now, updatedAt: now, ...overrides,
  };
}

class InMemoryStudentRepo implements StudentAdminRepository {
  items: StudentAdminRecord[] = [];
  async list(query: PagedQuery): Promise<PagedResult<StudentAdminRecord>> {
    const filtered = this.items.filter((s) => !s.deletedAt);
    return { items: filtered, page: query.page, pageSize: query.pageSize, total: filtered.length, totalPages: 1 };
  }
  async findById(id: string) { return this.items.find((s) => s.id === id && !s.deletedAt) ?? null; }
  async findByCpf(cpf: string) { return this.items.find((s) => s.cpf === cpf && !s.deletedAt) ?? null; }
  async create(input: CreateStudentRecord) {
    const now = new Date('2026-11-26T10:00:00.000Z');
    const rec: StudentAdminRecord = { id: String(this.items.length + 1), ...input, deletedAt: null, createdAt: now, updatedAt: now };
    this.items.push(rec); return rec;
  }
  async update(input: UpdateStudentRecord) {
    const idx = this.items.findIndex((s) => s.id === input.id && !s.deletedAt);
    if (idx < 0) return null;
    const cur = this.items[idx]!;
    const next = { ...cur, ...input, updatedAt: new Date('2026-11-26T11:00:00.000Z') } as StudentAdminRecord;
    this.items[idx] = next; return next;
  }
  async softDelete(id: string) {
    const s = await this.findById(id);
    if (!s) return false;
    this.items = this.items.map((i) => i.id === id ? { ...i, deletedAt: new Date(), status: 'inactive' } : i);
    return true;
  }
}

describe('StudentAdminService', () => {
  it('cria aluno e normaliza CPF', async () => {
    const repo = new InMemoryStudentRepo();
    const service = new StudentAdminService(repo);
    const dto = await service.create({ fullName: 'Aluno Teste', cpf: '529.982.247-25', status: 'active' });
    expect(dto.cpf).toBe('52998224725');
  });

  it('rejeita CPF duplicado', async () => {
    const repo = new InMemoryStudentRepo();
    repo.items.push(makeStudent());
    const service = new StudentAdminService(repo);
    await expect(service.create({ fullName: 'Outro', cpf: '52998224725' })).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejeita CPF inválido', async () => {
    const service = new StudentAdminService(new InMemoryStudentRepo());
    await expect(service.create({ fullName: 'Outro', cpf: '123.456.789-00' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('atualiza e faz soft delete', async () => {
    const repo = new InMemoryStudentRepo();
    repo.items.push(makeStudent());
    const service = new StudentAdminService(repo);
    const updated = await service.update({ id: '1', fullName: 'Nome Novo' });
    expect(updated.fullName).toBe('Nome Novo');
    await service.delete('1');
    await expect(service.getById('1')).rejects.toBeInstanceOf(NotFoundError);
  });
});
