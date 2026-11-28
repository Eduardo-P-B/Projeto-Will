import { describe, expect, it } from 'vitest';
import { MaintenanceAdminService } from '../../../src/main/application/services/maintenances/MaintenanceAdminService';
import { MaintenanceAvailabilityPolicy } from '../../../src/main/application/services/maintenances/MaintenanceAvailabilityPolicy';
import { BusinessRuleError, NotFoundError, ValidationError } from '../../../src/main/domain/errors';
import { MaintenanceStatus, VehicleStatus } from '../../../src/main/domain/enums';
import type { PagedResult } from '../../../src/main/domain/repositories/admin';
import type {
  CreateMaintenanceRecord,
  MaintenanceAdminRecord,
  MaintenanceAdminRepository,
  MaintenanceListQuery,
  MaintenanceRecord,
  UpdateMaintenanceRecord,
} from '../../../src/main/domain/repositories/maintenances';
import { DateRange } from '../../../src/main/domain/value-objects';

const NOW = new Date('2026-11-27T12:00:00.000Z');
const FAR_FUTURE = new Date('9999-12-31T23:59:59.999Z');

function makeRecord(overrides: Partial<MaintenanceAdminRecord> = {}): MaintenanceAdminRecord {
  return {
    id: '1',
    vehicleId: '10',
    vehiclePlate: 'ABC1D23',
    type: 'preventive',
    description: 'Troca de óleo',
    status: MaintenanceStatus.Scheduled,
    startAt: new Date('2026-11-20T08:00:00.000Z'),
    endAt: new Date('2026-11-20T18:00:00.000Z'),
    cost: '350.00',
    notes: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function isOpenAt(record: MaintenanceAdminRecord, at: Date): boolean {
  if (
    record.status === MaintenanceStatus.Completed ||
    record.status === MaintenanceStatus.Cancelled
  ) {
    return false;
  }
  return (
    record.startAt.getTime() <= at.getTime() &&
    (record.endAt === null || record.endAt.getTime() > at.getTime())
  );
}

class FakeMaintenanceRepo implements MaintenanceAdminRepository {
  records: MaintenanceAdminRecord[] = [];
  vehicles = new Map<string, VehicleStatus>();
  /** Status de veículo recebido em cada escrita (RN-10). */
  receivedVehicleStatus: Array<VehicleStatus | null> = [];
  cancelCalls = 0;

  async list(query: MaintenanceListQuery): Promise<PagedResult<MaintenanceAdminRecord>> {
    let items = [...this.records];
    if (query.vehicleId !== undefined) items = items.filter((r) => r.vehicleId === query.vehicleId);
    if (query.status !== undefined) items = items.filter((r) => r.status === query.status);
    items.sort((a, b) => b.startAt.getTime() - a.startAt.getTime());
    const total = items.length;
    const offset = (query.page - 1) * query.pageSize;
    return {
      items: items.slice(offset, offset + query.pageSize),
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async findById(id: string): Promise<MaintenanceAdminRecord | null> {
    return this.records.find((r) => r.id === id) ?? null;
  }

  async create(
    input: CreateMaintenanceRecord,
    vehicleStatus: VehicleStatus | null,
  ): Promise<MaintenanceAdminRecord> {
    const record: MaintenanceAdminRecord = {
      id: String(this.records.length + 1),
      vehiclePlate: 'ABC1D23',
      ...input,
      createdAt: NOW,
      updatedAt: NOW,
    };
    this.records.push(record);
    this.applyVehicleStatus(record.vehicleId, vehicleStatus);
    return record;
  }

  async update(
    input: UpdateMaintenanceRecord,
    vehicleStatus: VehicleStatus | null,
  ): Promise<MaintenanceAdminRecord | null> {
    const index = this.records.findIndex((r) => r.id === input.id);
    if (index < 0) return null;
    const current = this.records[index]!;
    const next: MaintenanceAdminRecord = {
      ...current,
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.startAt !== undefined ? { startAt: input.startAt } : {}),
      ...(input.endAt !== undefined ? { endAt: input.endAt } : {}),
      ...(input.cost !== undefined ? { cost: input.cost } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    };
    this.records[index] = next;
    this.applyVehicleStatus(current.vehicleId, vehicleStatus);
    return next;
  }

  async cancel(
    id: string,
    vehicleStatus: VehicleStatus | null,
  ): Promise<MaintenanceAdminRecord | null> {
    this.cancelCalls += 1;
    const index = this.records.findIndex((r) => r.id === id);
    if (index < 0) return null;
    const current = this.records[index]!;
    const next: MaintenanceAdminRecord = { ...current, status: MaintenanceStatus.Cancelled };
    this.records[index] = next;
    this.applyVehicleStatus(current.vehicleId, vehicleStatus);
    return next;
  }

  async countOpenByVehicle(vehicleId: string, at: Date, excludeId?: string): Promise<number> {
    return this.records.filter(
      (r) => r.vehicleId === vehicleId && r.id !== excludeId && isOpenAt(r, at),
    ).length;
  }

  async findVehicleStatus(vehicleId: string): Promise<VehicleStatus | null> {
    return this.vehicles.get(vehicleId) ?? null;
  }

  async listOpenByVehicle(vehicleId: string, at: Date): Promise<readonly MaintenanceRecord[]> {
    return this.records
      .filter((r) => r.vehicleId === vehicleId && isOpenAt(r, at))
      .map((r) => ({
        id: r.id,
        vehicleId: r.vehicleId,
        status: r.status,
        period: new DateRange(r.startAt, r.endAt ?? FAR_FUTURE),
      }));
  }

  private applyVehicleStatus(vehicleId: string, status: VehicleStatus | null): void {
    this.receivedVehicleStatus.push(status);
    if (status === null) return;
    const current = this.vehicles.get(vehicleId);
    // Espelha a guarda SQL: nunca sobrescreve veículo inativo.
    if (current === undefined || current === VehicleStatus.Inactive) return;
    this.vehicles.set(vehicleId, status);
  }
}

function makeService(repo: FakeMaintenanceRepo): MaintenanceAdminService {
  return new MaintenanceAdminService(repo, () => NOW);
}

describe('MaintenanceAdminService — criação', () => {
  it('cria manutenção futura sem alterar o status do veículo', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    const service = makeService(repo);

    const dto = await service.create({
      vehicleId: '10',
      type: 'preventive',
      description: 'Revisão dos 10 mil km',
      startAt: '2026-12-10T08:00:00Z',
      endAt: '2026-12-10T18:00:00Z',
      cost: '350',
    });

    expect(dto.status).toBe('scheduled');
    expect(dto.startAt).toBe('2026-12-10T08:00:00.000Z');
    expect(dto.endAt).toBe('2026-12-10T18:00:00.000Z');
    expect(dto.cost).toBe('350.00');
    expect(repo.receivedVehicleStatus).toEqual([null]);
    expect(repo.vehicles.get('10')).toBe(VehicleStatus.Available);
  });

  it('marca o veículo como em manutenção quando a manutenção já cobre o instante atual (RN-10)', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    const service = makeService(repo);

    await service.create({
      vehicleId: '10',
      type: 'corrective',
      description: 'Reparo emergencial',
      startAt: '2026-11-27T09:00:00Z',
    });

    expect(repo.receivedVehicleStatus).toEqual([VehicleStatus.Maintenance]);
    expect(repo.vehicles.get('10')).toBe(VehicleStatus.Maintenance);
  });

  it('rejeita período inválido (fim antes do início)', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    const service = makeService(repo);

    await expect(
      service.create({
        vehicleId: '10',
        type: 'preventive',
        description: 'Período invertido',
        startAt: '2026-12-10T18:00:00Z',
        endAt: '2026-12-10T08:00:00Z',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('aceita fim igual ao início (período de duração zero, como no banco)', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    const service = makeService(repo);

    const dto = await service.create({
      vehicleId: '10',
      type: 'inspection',
      description: 'Vistoria pontual',
      startAt: '2026-12-10T08:00:00Z',
      endAt: '2026-12-10T08:00:00Z',
    });

    expect(dto.startAt).toBe(dto.endAt);
  });

  it('rejeita custo negativo e custo mal formatado', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    const service = makeService(repo);

    const base = {
      vehicleId: '10',
      type: 'preventive' as const,
      description: 'Custo inválido',
      startAt: '2026-12-10T08:00:00Z',
    };

    await expect(service.create({ ...base, cost: '-10.00' })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.create({ ...base, cost: '12.345' })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.create({ ...base, cost: 'abc' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejeita data sem fuso explícito', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    const service = makeService(repo);

    await expect(
      service.create({
        vehicleId: '10',
        type: 'preventive',
        description: 'Sem fuso',
        startAt: '2026-12-10T08:00:00',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejeita veículo inexistente e veículo inativo', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('11', VehicleStatus.Inactive);
    const service = makeService(repo);

    await expect(
      service.create({
        vehicleId: '99',
        type: 'preventive',
        description: 'Veículo inexistente',
        startAt: '2026-12-10T08:00:00Z',
      }),
    ).rejects.toBeInstanceOf(NotFoundError);

    await expect(
      service.create({
        vehicleId: '11',
        type: 'preventive',
        description: 'Veículo inativo',
        startAt: '2026-12-10T08:00:00Z',
      }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });
});

describe('MaintenanceAdminService — atualização e cancelamento', () => {
  it('não permite sair de completed para scheduled', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    repo.records.push(makeRecord({ status: MaintenanceStatus.Completed }));
    const service = makeService(repo);

    await expect(
      service.update({ id: '1', status: MaintenanceStatus.Scheduled }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });

  it('não permite reabrir manutenção cancelada', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    repo.records.push(makeRecord({ status: MaintenanceStatus.Cancelled }));
    const service = makeService(repo);

    await expect(
      service.update({ id: '1', status: MaintenanceStatus.InProgress }),
    ).rejects.toBeInstanceOf(BusinessRuleError);
  });

  it('marca o veículo como em manutenção ao iniciar manutenção agendada para agora', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    repo.records.push(
      makeRecord({
        status: MaintenanceStatus.Scheduled,
        startAt: new Date('2026-11-27T12:00:00.000Z'),
        endAt: null,
      }),
    );
    const service = makeService(repo);

    await service.update({ id: '1', status: MaintenanceStatus.InProgress });

    expect(repo.receivedVehicleStatus).toEqual([VehicleStatus.Maintenance]);
    expect(repo.vehicles.get('10')).toBe(VehicleStatus.Maintenance);
  });

  it('devolve o veículo para available ao concluir a única manutenção aberta', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Maintenance);
    repo.records.push(
      makeRecord({ status: MaintenanceStatus.InProgress, startAt: new Date('2026-11-27T09:00:00Z'), endAt: null }),
    );
    const service = makeService(repo);

    await service.update({ id: '1', status: MaintenanceStatus.Completed });

    expect(repo.receivedVehicleStatus).toEqual([VehicleStatus.Available]);
    expect(repo.vehicles.get('10')).toBe(VehicleStatus.Available);
  });

  it('mantém o veículo em manutenção quando existe outra manutenção aberta', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Maintenance);
    repo.records.push(
      makeRecord({ id: '1', status: MaintenanceStatus.InProgress, startAt: new Date('2026-11-27T09:00:00Z'), endAt: null }),
      makeRecord({ id: '2', status: MaintenanceStatus.InProgress, startAt: new Date('2026-11-27T10:00:00Z'), endAt: null }),
    );
    const service = makeService(repo);

    await service.cancel('1');

    expect(repo.receivedVehicleStatus).toEqual([VehicleStatus.Maintenance]);
    expect(repo.vehicles.get('10')).toBe(VehicleStatus.Maintenance);
  });

  it('cancela manutenção aberta e devolve o veículo para available', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Maintenance);
    repo.records.push(
      makeRecord({ status: MaintenanceStatus.InProgress, startAt: new Date('2026-11-27T09:00:00Z'), endAt: null }),
    );
    const service = makeService(repo);

    const dto = await service.cancel('1');

    expect(dto.status).toBe('cancelled');
    expect(repo.receivedVehicleStatus).toEqual([VehicleStatus.Available]);
    expect(repo.vehicles.get('10')).toBe(VehicleStatus.Available);
  });

  it('cancelar é idempotente e não mexe no veículo na segunda chamada', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Maintenance);
    repo.records.push(
      makeRecord({ status: MaintenanceStatus.InProgress, startAt: new Date('2026-11-27T09:00:00Z'), endAt: null }),
    );
    const service = makeService(repo);

    await service.cancel('1');
    const again = await service.cancel('1');

    expect(again.status).toBe('cancelled');
    expect(repo.cancelCalls).toBe(1);
    expect(repo.receivedVehicleStatus).toHaveLength(1);
  });

  it('nunca reativa veículo inativo ao cancelar manutenção', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Inactive);
    repo.records.push(
      makeRecord({ status: MaintenanceStatus.InProgress, startAt: new Date('2026-11-27T09:00:00Z'), endAt: null }),
    );
    const service = makeService(repo);

    await service.cancel('1');

    expect(repo.receivedVehicleStatus).toEqual([null]);
    expect(repo.vehicles.get('10')).toBe(VehicleStatus.Inactive);
  });

  it('rejeita update sem campos e período inválido após merge', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    repo.records.push(makeRecord());
    const service = makeService(repo);

    await expect(service.update({ id: '1' })).rejects.toBeInstanceOf(ValidationError);
    await expect(
      service.update({ id: '1', endAt: '2026-11-19T08:00:00Z' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('retorna NOT_FOUND para manutenção inexistente', async () => {
    const service = makeService(new FakeMaintenanceRepo());
    await expect(service.getById('99')).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.cancel('99')).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.update({ id: '99', notes: 'x' })).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('MaintenanceAdminService — listagem e disponibilidade', () => {
  it('lista paginado, ordenado por start_at desc e com filtros', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    repo.records.push(
      makeRecord({ id: '1', startAt: new Date('2026-11-20T08:00:00Z') }),
      makeRecord({ id: '2', startAt: new Date('2026-11-25T08:00:00Z'), status: MaintenanceStatus.Completed }),
      makeRecord({ id: '3', vehicleId: '11', startAt: new Date('2026-11-26T08:00:00Z') }),
    );
    const service = makeService(repo);

    const page = await service.list({ page: 1, pageSize: 2 });
    expect(page.total).toBe(3);
    expect(page.items.map((item) => item.id)).toEqual(['3', '2']);

    const filtered = await service.list({ vehicleId: '10', status: 'completed' });
    expect(filtered.items.map((item) => item.id)).toEqual(['2']);
  });

  it('expõe as manutenções abertas que cobrem o instante (consulta do agendamento)', async () => {
    const repo = new FakeMaintenanceRepo();
    repo.vehicles.set('10', VehicleStatus.Available);
    repo.records.push(
      makeRecord({ id: '1', status: MaintenanceStatus.InProgress, startAt: new Date('2026-11-27T09:00:00Z'), endAt: null }),
      makeRecord({ id: '2', status: MaintenanceStatus.Scheduled, startAt: new Date('2026-12-01T09:00:00Z'), endAt: null }),
      makeRecord({ id: '3', status: MaintenanceStatus.Completed, startAt: new Date('2026-11-27T09:00:00Z'), endAt: null }),
    );
    const service = makeService(repo);

    const open = await service.listBlockingForVehicle('10', NOW);

    expect(open.map((record) => record.id)).toEqual(['1']);
  });
});

describe('MaintenanceAvailabilityPolicy (RN-10)', () => {
  const policy = new MaintenanceAvailabilityPolicy();

  it('considera aberta a manutenção em andamento', () => {
    const record = makeRecord({
      status: MaintenanceStatus.InProgress,
      startAt: new Date('2026-11-27T09:00:00Z'),
      endAt: null,
    });
    expect(policy.isOpenAt(record, NOW)).toBe(true);
  });

  it('não considera aberta a manutenção futura', () => {
    const record = makeRecord({
      status: MaintenanceStatus.Scheduled,
      startAt: new Date('2026-12-01T09:00:00Z'),
      endAt: null,
    });
    expect(policy.isOpenAt(record, NOW)).toBe(false);
  });

  it('não considera aberta a manutenção concluída ou cancelada', () => {
    const startAt = new Date('2026-11-27T09:00:00Z');
    expect(policy.isOpenAt(makeRecord({ status: MaintenanceStatus.Completed, startAt, endAt: null }), NOW)).toBe(false);
    expect(policy.isOpenAt(makeRecord({ status: MaintenanceStatus.Cancelled, startAt, endAt: null }), NOW)).toBe(false);
  });

  it('respeita o fim do período (fim exclusivo)', () => {
    const record = makeRecord({
      status: MaintenanceStatus.InProgress,
      startAt: new Date('2026-11-27T08:00:00Z'),
      endAt: new Date('2026-11-27T12:00:00Z'),
    });
    expect(policy.isOpenAt(record, NOW)).toBe(false);
  });

  it('não altera status de veículo inativo', () => {
    expect(
      policy.resolveVehicleStatus({
        currentVehicleStatus: VehicleStatus.Inactive,
        subjectOpenAt: true,
        wasOpenAt: false,
        openOtherCount: 0,
      }),
    ).toBeNull();
  });
});
