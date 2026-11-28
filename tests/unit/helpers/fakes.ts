import {
  CategoryCode,
  HabilitationProcessType,
  LessonStatus,
  VehicleStatus,
  WeatherCondition,
} from '../../../src/main/domain/enums';
import type { WeatherGateway } from '../../../src/main/domain/gateways';
import type {
  InstructorRecord,
  InstructorRepository,
  PracticalLessonDetailRecord,
  PracticalLessonDraft,
  PracticalLessonRepository,
  StudentRecord,
  StudentRepository,
  VehicleRecord,
  VehicleRepository,
} from '../../../src/main/domain/repositories';
import { DateRange } from '../../../src/main/domain/value-objects';

/** Converte um rascunho no registro persistido que o repositório real devolveria. */
export function detailFromDraft(
  draft: PracticalLessonDraft,
  id = 'l-new',
): PracticalLessonDetailRecord {
  return {
    id,
    studentId: draft.studentId,
    studentName: 'Aluno Teste',
    instructorId: draft.instructorId,
    instructorName: 'Instrutor Teste',
    vehicleId: draft.vehicleId,
    vehiclePlate: 'ABC1D23',
    category: draft.category,
    categoryId: '2',
    period: draft.period,
    status: draft.status,
    ...(draft.notes !== undefined ? { notes: draft.notes } : {}),
    ...(draft.rescheduledFromId !== undefined
      ? { rescheduledFromId: draft.rescheduledFromId }
      : {}),
    createdAt: new Date('2026-11-27T00:00:00Z'),
    updatedAt: new Date('2026-11-27T00:00:00Z'),
  };
}

export function makeDetail(
  overrides: Partial<PracticalLessonDetailRecord> = {},
): PracticalLessonDetailRecord {
  return {
    id: 'l1',
    studentId: 's1',
    studentName: 'Aluno Teste',
    instructorId: 'i1',
    instructorName: 'Instrutor Teste',
    vehicleId: 'v1',
    vehiclePlate: 'ABC1D23',
    category: CategoryCode.B,
    categoryId: '2',
    period: new DateRange(new Date('2026-11-30T10:00:00Z'), new Date('2026-11-30T11:00:00Z')),
    status: LessonStatus.Scheduled,
    createdAt: new Date('2026-11-27T00:00:00Z'),
    updatedAt: new Date('2026-11-27T00:00:00Z'),
    ...overrides,
  };
}

/** Repositório de aulas completo em memória-fake; cada teste sobrescreve só o que precisa. */
export function fakeLessonRepository(
  overrides: Partial<PracticalLessonRepository> = {},
): PracticalLessonRepository {
  return {
    findById: async () => null,
    findDetailById: async () => null,
    listByInstructorAndPeriod: async () => [],
    listByVehicleAndPeriod: async () => [],
    listByStudentAndPeriod: async () => [],
    listByPeriod: async () => [],
    listByStudent: async () => [],
    listScheduledBetween: async () => [],
    listDetails: async (query) => ({
      items: [],
      page: query.page,
      pageSize: query.pageSize,
      total: 0,
      totalPages: 1,
    }),
    save: async (draft) => detailFromDraft(draft),
    saveMany: async () => undefined,
    updateStatus: async () => null,
    reschedule: async (_id, draft) => detailFromDraft(draft, 'l-resched'),
    ...overrides,
  };
}

export function makeStudent(overrides: Partial<StudentRecord> = {}): StudentRecord {
  return {
    id: 's1',
    name: 'Aluno',
    theoryExamApproved: true,
    learningLicenseIssued: true,
    habilitationProcessType: HabilitationProcessType.FirstHabilitationB,
    ...overrides,
  };
}

export function fakeStudentRepository(
  student: StudentRecord | null = makeStudent(),
  byUser: StudentRecord | null = null,
): StudentRepository {
  return { findById: async () => student, findByUserId: async () => byUser };
}

export function makeInstructor(overrides: Partial<InstructorRecord> = {}): InstructorRecord {
  return {
    id: 'i1',
    name: 'Instrutor',
    authorizedCategories: [CategoryCode.B],
    active: true,
    ...overrides,
  };
}

export function fakeInstructorRepository(
  instructor: InstructorRecord | null = makeInstructor(),
  byUser: InstructorRecord | null = null,
): InstructorRepository {
  return { findById: async () => instructor, findByUserId: async () => byUser };
}

export function makeVehicle(overrides: Partial<VehicleRecord> = {}): VehicleRecord {
  return {
    id: 'v1',
    plate: 'ABC1D23',
    category: CategoryCode.B,
    status: VehicleStatus.Available,
    ...overrides,
  };
}

export function fakeVehicleRepository(
  vehicle: VehicleRecord | null = makeVehicle(),
): VehicleRepository {
  return { findById: async () => vehicle };
}

export function fakeWeather(
  condition: WeatherCondition = WeatherCondition.Clear,
  extra: { rainProbabilityPercent?: number; floodRisk?: boolean } = {},
): WeatherGateway {
  return {
    getForecast: async ({ date }) => ({
      date,
      condition,
      rainProbabilityPercent: extra.rainProbabilityPercent ?? 0,
      floodRisk: extra.floodRisk ?? false,
    }),
  };
}
