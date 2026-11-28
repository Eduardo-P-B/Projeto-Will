import { describe, expect, it } from 'vitest';
import { VehicleAdminService } from '../../../src/main/application/services/vehicles/VehicleAdminService';
import { ConflictError, NotFoundError, ValidationError } from '../../../src/main/domain/errors';
import type {
  CreateVehicleRecord,
  PagedQuery,
  PagedResult,
  UpdateVehicleRecord,
  VehicleAdminRecord,
  VehicleAdminRepository,
} from '../../../src/main/domain/repositories/admin';

function makeVehicle(overrides: Partial<VehicleAdminRecord> = {}): VehicleAdminRecord {
  const now = new Date('2026-11-26T10:00:00.000Z');
  return {
    id: '1', categoryId: '1', plate: 'ABC1D23', brand: 'Fiat', model: 'Mobi', modelYear: 2024,
    color: 'Branco', status: 'available', fipeCode: null, fipeValue: null,
    deletedAt: null, createdAt: now, updatedAt: now, ...overrides,
  };
}

class InMemoryVehicleRepo implements VehicleAdminRepository {
  items: VehicleAdminRecord[] = [];
  categories = new Set(['1', '2']);
  async list(query: PagedQuery): Promise<PagedResult<VehicleAdminRecord>> {
    const filtered = this.items.filter((v) => !v.deletedAt);
    return { items: filtered, page: query.page, pageSize: query.pageSize, total: filtered.length, totalPages: 1 };
  }
  async findById(id: string) { return this.items.find((v) => v.id === id && !v.deletedAt) ?? null; }
  async findByPlate(plate: string) { return this.items.find((v) => v.plate === plate && !v.deletedAt) ?? null; }
  async create(input: CreateVehicleRecord) {
    const now = new Date('2026-11-26T10:00:00.000Z');
    const rec: VehicleAdminRecord = { id: String(this.items.length + 1), ...input, deletedAt: null, createdAt: now, updatedAt: now };
    this.items.push(rec); return rec;
  }
  async update(input: UpdateVehicleRecord) {
    const idx = this.items.findIndex((v) => v.id === input.id && !v.deletedAt);
    if (idx < 0) return null;
    const cur = this.items[idx]!;
    const next = { ...cur, ...input, updatedAt: new Date('2026-11-26T11:00:00.000Z') } as VehicleAdminRecord;
    this.items[idx] = next; return next;
  }
  async softDelete(id: string) {
    const v = await this.findById(id);
    if (!v) return false;
    this.items = this.items.map((i) => i.id === id ? { ...i, deletedAt: new Date(), status: 'inactive' } : i);
    return true;
  }
  async categoryExists(categoryId: string) { return this.categories.has(categoryId); }
}

describe('VehicleAdminService', () => {
  it('cria veículo e normaliza placa', async () => {
    const repo = new InMemoryVehicleRepo();
    const service = new VehicleAdminService(repo);
    const dto = await service.create({
      categoryId: '1', plate: 'abc-1d23', brand: 'Fiat', model: 'Mobi', modelYear: 2024, status: 'available',
    });
    expect(dto.plate).toBe('ABC1D23');
    expect(dto.status).toBe('available');
  });

  it('rejeita placa duplicada, placa inválida e categoria inexistente', async () => {
    const repo = new InMemoryVehicleRepo();
    repo.items.push(makeVehicle());
    const service = new VehicleAdminService(repo);
    await expect(service.create({ categoryId: '1', plate: 'ABC1D23', brand: 'VW', model: 'Gol', modelYear: 2020 }))
      .rejects.toBeInstanceOf(ConflictError);
    await expect(service.create({ categoryId: '1', plate: 'INVALIDA', brand: 'VW', model: 'Gol', modelYear: 2020 }))
      .rejects.toBeInstanceOf(ValidationError);
    await expect(service.create({ categoryId: '999', plate: 'DEF2G34', brand: 'VW', model: 'Gol', modelYear: 2020 }))
      .rejects.toBeInstanceOf(ValidationError);
  });

  it('atualiza status e faz soft delete', async () => {
    const repo = new InMemoryVehicleRepo();
    repo.items.push(makeVehicle());
    const service = new VehicleAdminService(repo);
    const updated = await service.update({ id: '1', status: 'maintenance' });
    expect(updated.status).toBe('maintenance');
    await service.delete('1');
    await expect(service.getById('1')).rejects.toBeInstanceOf(NotFoundError);
  });
});
