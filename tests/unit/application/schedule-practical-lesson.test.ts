import { describe, expect, it } from 'vitest';
import { SchedulePracticalLessonService } from '../../../src/main/application/services';
import { CategoryCode, HabilitationProcessType, LessonStatus, VehicleStatus, WeatherCondition } from '../../../src/main/domain/enums';
import { BusinessRuleError, ConflictError } from '../../../src/main/domain/errors';
import type { PracticalLessonDraft, PracticalLessonRecord } from '../../../src/main/domain/repositories';
import { DateRange } from '../../../src/main/domain/value-objects';
import {
  fakeInstructorRepository,
  fakeLessonRepository,
  fakeStudentRepository,
  fakeVehicleRepository,
  fakeWeather,
  makeInstructor,
  makeStudent,
  makeVehicle,
  detailFromDraft,
} from '../helpers/fakes';

const slot = {
  startAt: new Date('2026-11-27T10:00:00Z'),
  endAt: new Date('2026-11-27T11:00:00Z'),
};
const input = { studentId: 's1', instructorId: 'i1', vehicleId: 'v1', category: CategoryCode.B, ...slot };

function build(overrides: {
  student?: ReturnType<typeof fakeStudentRepository>;
  instructor?: ReturnType<typeof fakeInstructorRepository>;
  vehicle?: ReturnType<typeof fakeVehicleRepository>;
  lessons?: ReturnType<typeof fakeLessonRepository>;
  weather?: ReturnType<typeof fakeWeather>;
} = {}) {
  const saved: PracticalLessonDraft[] = [];
  const lessons =
    overrides.lessons ??
    fakeLessonRepository({
      save: async (draft) => {
        saved.push(draft);
        return detailFromDraft(draft);
      },
    });
  const service = new SchedulePracticalLessonService({
    students: overrides.student ?? fakeStudentRepository(),
    instructors: overrides.instructor ?? fakeInstructorRepository(),
    vehicles: overrides.vehicle ?? fakeVehicleRepository(),
    lessons,
    maintenances: { listOpenByVehicle: async () => [] } as never,
    weather: overrides.weather ?? fakeWeather(),
  });
  return { service, saved };
}

describe('SchedulePracticalLessonService - integração de regras RN-01..RN-08', () => {
  it('agenda aula válida sem enviar id (o banco gera a chave) e grava o clima', async () => {
    const { service, saved } = build();
    const result = await service.execute(input);
    expect(result.status).toBe(LessonStatus.Scheduled);
    expect(result.id).toBe('l-new');
    expect(saved).toHaveLength(1);
    expect(saved[0]).not.toHaveProperty('id');
    expect(saved[0]?.weather).toEqual({ condition: WeatherCondition.Clear, rainProbabilityPercent: 0, floodRisk: false });
  });

  it('RN-01: bloqueia primeira habilitação sem exame teórico e não persiste nada', async () => {
    const { service, saved } = build({ student: fakeStudentRepository(makeStudent({ theoryExamApproved: false })) });
    await expect(service.execute(input)).rejects.toThrow(BusinessRuleError);
    expect(saved).toHaveLength(0);
  });

  it('RN-01: mudança de categoria não exige etapa teórica de primeira habilitação', async () => {
    const { service } = build({
      student: fakeStudentRepository(
        makeStudent({ habilitationProcessType: HabilitationProcessType.ChangeC, theoryExamApproved: false, learningLicenseIssued: false }),
      ),
      instructor: fakeInstructorRepository(makeInstructor({ authorizedCategories: [CategoryCode.C] })),
      vehicle: fakeVehicleRepository(makeVehicle({ category: CategoryCode.C })),
    });
    const result = await service.execute({ ...input, category: CategoryCode.C });
    expect(result.status).toBe(LessonStatus.Scheduled);
  });

  it('RN-03: recusa instrutor não habilitado na categoria', async () => {
    const { service } = build({ instructor: fakeInstructorRepository(makeInstructor({ authorizedCategories: [CategoryCode.A] })) });
    await expect(service.execute(input)).rejects.toThrow(BusinessRuleError);
  });

  it('recusa instrutor inativo', async () => {
    const { service } = build({ instructor: fakeInstructorRepository(makeInstructor({ active: false })) });
    await expect(service.execute(input)).rejects.toThrow('Instrutor inativo');
  });

  it('RN-04: recusa veículo em manutenção', async () => {
    const { service } = build({ vehicle: fakeVehicleRepository(makeVehicle({ status: VehicleStatus.Maintenance })) });
    await expect(service.execute(input)).rejects.toThrow(BusinessRuleError);
  });

  it('RN-05: recusa conflito de horário do instrutor', async () => {
    const existing: PracticalLessonRecord = {
      id: 'x', studentId: 's9', instructorId: 'i1', vehicleId: 'v9', category: CategoryCode.B,
      status: LessonStatus.Scheduled, period: new DateRange(new Date('2026-11-27T10:30:00Z'), new Date('2026-11-27T11:30:00Z')),
    };
    const { service } = build({ lessons: fakeLessonRepository({ listByInstructorAndPeriod: async () => [existing] }) });
    await expect(service.execute(input)).rejects.toThrow(ConflictError);
  });

  it('RN-06: bloqueia aula de moto com chuva', async () => {
    const { service } = build({
      instructor: fakeInstructorRepository(makeInstructor({ authorizedCategories: [CategoryCode.A] })),
      vehicle: fakeVehicleRepository(makeVehicle({ category: CategoryCode.A })),
      weather: fakeWeather(WeatherCondition.Rain, { rainProbabilityPercent: 90 }),
    });
    await expect(service.execute({ ...input, category: CategoryCode.A })).rejects.toThrow('moto');
  });

  it('RN-06: aula de carro com chuva leve segue normalmente', async () => {
    const { service } = build({ weather: fakeWeather(WeatherCondition.Rain, { rainProbabilityPercent: 90 }) });
    const result = await service.execute(input);
    expect(result.status).toBe(LessonStatus.Scheduled);
  });

  it('RN-07/RN-08: remarca todas as aulas afetadas em alagamento e lança erro', async () => {
    const affected: PracticalLessonRecord[] = [
      {
        id: 'l2', studentId: 's2', instructorId: 'i2', vehicleId: 'v2', category: CategoryCode.B,
        status: LessonStatus.Scheduled, period: new DateRange(new Date('2026-11-27T10:30:00Z'), new Date('2026-11-27T11:30:00Z')),
      },
    ];
    const savedMany: PracticalLessonRecord[] = [];
    const histories: unknown[] = [];
    const { service } = build({
      weather: fakeWeather(WeatherCondition.FloodRisk, { rainProbabilityPercent: 100, floodRisk: true }),
      lessons: fakeLessonRepository({
        listByPeriod: async () => affected,
        saveMany: async (lessons, history) => {
          savedMany.push(...lessons);
          histories.push(...(history ?? []));
        },
      }),
    });
    await expect(service.execute(input)).rejects.toThrow(BusinessRuleError);
    expect(savedMany).toHaveLength(1);
    expect(savedMany[0]?.status).toBe(LessonStatus.Rescheduled);
    expect(histories).toHaveLength(1);
  });

  it('ADR-005: sem previsão, aula de moto exige confirmação explícita', async () => {
    const deps = {
      instructor: fakeInstructorRepository(makeInstructor({ authorizedCategories: [CategoryCode.A] })),
      vehicle: fakeVehicleRepository(makeVehicle({ category: CategoryCode.A })),
      weather: fakeWeather(WeatherCondition.Unknown),
    };
    const motoInput = { ...input, category: CategoryCode.A };

    await expect(build(deps).service.execute(motoInput)).rejects.toThrow('confirmação explícita');

    const confirmed = await build(deps).service.execute({ ...motoInput, confirmWeatherUnavailable: true });
    expect(confirmed.weatherWarning).toContain('indisponível');
  });

  it('ADR-005: sem previsão, aula de carro segue com aviso', async () => {
    const result = await build({ weather: fakeWeather(WeatherCondition.Unknown) }).service.execute(input);
    expect(result.status).toBe(LessonStatus.Scheduled);
    expect(result.weatherWarning).toContain('indisponível');
  });
});
