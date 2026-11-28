import { describe, expect, it, vi } from 'vitest';
import { SettingsService } from '../../../src/main/application/services/settings/SettingsService';
import { SchedulePracticalLessonService } from '../../../src/main/application/services';
import { CategoryCode, WeatherCondition } from '../../../src/main/domain/enums';
import {
  BusinessRuleError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../src/main/domain/errors';
import type {
  SettingChange,
  SettingRecord,
  SettingsRepository,
} from '../../../src/main/domain/repositories';
import {
  fakeInstructorRepository,
  fakeLessonRepository,
  fakeStudentRepository,
  fakeVehicleRepository,
  fakeWeather,
  makeInstructor,
  makeVehicle,
} from '../helpers/fakes';

const NOW = new Date('2026-11-27T12:00:00Z');
const admin = { id: 'u1', role: 'admin' };

const rec = (over: Partial<SettingRecord>): SettingRecord => ({
  id: '6',
  key: 'theory.class.maxStudents',
  scope: 'client',
  uf: null,
  valueType: 'integer',
  value: '15',
  description: null,
  legalReference: null,
  editable: true,
  updatedAt: NOW,
  ...over,
});

function build(records: SettingRecord[]) {
  const update = vi.fn(async (c: SettingChange) => ({
    ...records.find((r) => r.id === c.id)!,
    value: c.newValue,
  }));
  const repo: SettingsRepository = {
    list: async () => records,
    findById: async (id) => records.find((r) => r.id === id) ?? null,
    findByKey: async (key) => records.find((r) => r.key === key) ?? null,
    update,
  };
  return { service: new SettingsService(repo, () => NOW), update };
}

describe('SettingsService (US-37)', () => {
  it('piso federal é somente leitura', async () => {
    const { service, update } = build([
      rec({
        id: '1',
        key: 'theory.exam.minCorrect',
        scope: 'federal',
        editable: false,
        value: '20',
      }),
    ]);
    await expect(service.update(admin, { id: '1', value: 10 })).rejects.toThrow(
      'piso legal federal',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('só administrador altera', async () => {
    const { service } = build([rec({})]);
    await expect(
      service.update({ id: 'u', role: 'instructor' }, { id: '6', value: 10 }),
    ).rejects.toThrow(ForbiddenError);
  });

  it('capacidade da turma só pode endurecer: nunca acima de 15', async () => {
    const { service, update } = build([rec({})]);
    await expect(service.update(admin, { id: '6', value: 16 })).rejects.toThrow('No máximo 15');
    await expect(service.update(admin, { id: '6', value: 0 })).rejects.toThrow(ValidationError);
    await expect(service.update(admin, { id: '6', value: 'abc' })).rejects.toThrow(ValidationError);
    const ok = await service.update(admin, { id: '6', value: 12, reason: 'Sala menor' });
    expect(ok.value).toBe('12');
    expect(update.mock.calls[0]?.[0]).toMatchObject({
      id: '6',
      newValue: '12',
      changedByUserId: 'u1',
      reason: 'Sala menor',
    });
  });

  it('valor igual ao atual não gera histórico; parâmetro inexistente vira NOT_FOUND', async () => {
    const { service, update } = build([rec({})]);
    await service.update(admin, { id: '6', value: 15 });
    expect(update).not.toHaveBeenCalled();
    await expect(service.update(admin, { id: '99', value: 1 })).rejects.toThrow(NotFoundError);
  });

  it('getInteger usa fallback para valor ausente, inválido ou fora do limite', async () => {
    const { service } = build([
      rec({ value: '99' }),
      rec({ id: '7', key: 'scheduling.reminderHoursBefore', value: '48' }),
    ]);
    expect(await service.getInteger('theory.class.maxStudents', 15)).toBe(15);
    expect(await service.getInteger('scheduling.reminderHoursBefore', 24)).toBe(48);
    expect(await service.getInteger('nao.existe', 7)).toBe(7);
  });
});

describe('Política do cliente: limiar de chuva para aula de moto', () => {
  const motoDeps = (probability: number, threshold: number | undefined) =>
    new SchedulePracticalLessonService(
      {
        students: fakeStudentRepository(),
        instructors: fakeInstructorRepository(
          makeInstructor({ authorizedCategories: [CategoryCode.A] }),
        ),
        vehicles: fakeVehicleRepository(makeVehicle({ category: CategoryCode.A })),
        lessons: fakeLessonRepository(),
        maintenances: { listOpenByVehicle: async () => [] } as never,
        weather: fakeWeather(WeatherCondition.Clear, { rainProbabilityPercent: probability }),
        ...(threshold !== undefined
          ? { rainProbabilityBlockMotorcycle: async () => threshold }
          : {}),
      },
      () => NOW,
    );
  const input = {
    studentId: 's1',
    instructorId: 'i1',
    vehicleId: 'v1',
    category: CategoryCode.A,
    startAt: new Date('2026-11-28T10:00:00Z'),
    endAt: new Date('2026-11-28T11:00:00Z'),
  };

  it('bloqueia moto quando a probabilidade atinge o limite, mesmo com céu limpo', async () => {
    await expect(motoDeps(80, 70).execute(input)).rejects.toThrow(BusinessRuleError);
    await expect(motoDeps(80, 70).execute(input)).rejects.toThrow('limite da autoescola: 70%');
  });

  it('libera abaixo do limite e quando a política não está configurada', async () => {
    expect((await motoDeps(60, 70).execute(input)).status).toBe('scheduled');
    expect((await motoDeps(95, undefined).execute(input)).status).toBe('scheduled');
  });
});
