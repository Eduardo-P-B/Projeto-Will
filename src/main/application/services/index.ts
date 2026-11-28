import { BusinessRuleError, NotFoundError } from '../../domain/errors';
import {
  CategoryCode,
  type HabilitationProcessType,
  LessonStatus,
  MaintenanceStatus,
  VehicleStatus,
  WeatherCondition,
} from '../../domain/enums';
import type { Clock, WeatherForecast, WeatherGateway } from '../../domain/gateways';
import { FEDERAL_FLOOR, practicalHoursRequiredForProcess } from '../../domain/legislation/federalFloor';
import type {
  InstructorRecord,
  InstructorRepository,
  LessonStatusHistoryEntry,
  MaintenanceRepository,
  PracticalLessonDraft,
  PracticalLessonRecord,
  PracticalLessonRepository,
  StudentEvaluationRepository,
  StudentRecord,
  StudentRepository,
  TheoryClassRepository,
  VehicleRecord,
  VehicleRepository,
} from '../../domain/repositories';
import {
  LessonCategoryRule,
  ScheduleConflictRule,
  TheoryClassCapacityRule,
  TheoryPrerequisiteRule,
  VehicleAvailabilityRule,
  WeatherLessonRule,
} from '../../domain/rules';
import { DateRange } from '../../domain/value-objects';
import type {
  EnrollTheoryClassInput,
  OpenMaintenanceInput,
  PracticalLessonDto,
  ReminderCandidateDto,
  SchedulePracticalLessonInput,
  StudentReportDto,
} from '../dtos';
import { toPracticalLessonDto } from './lessons/lessonDtoMapper';

/** Resultado das validações de domínio de um agendamento (sem persistir). */
export interface ValidatedPracticalLesson {
  readonly student: StudentRecord;
  readonly instructor: InstructorRecord;
  readonly vehicle: VehicleRecord;
  readonly period: DateRange;
  readonly forecast: WeatherForecast;
  /** Aviso (não bloqueante) quando a previsão não pôde ser consultada (RN-08, ADR-005). */
  readonly weatherWarning: string | null;
}

export class SchedulePracticalLessonService {
  private readonly theoryPrerequisite = new TheoryPrerequisiteRule();
  private readonly categoryRule = new LessonCategoryRule();
  private readonly availabilityRule = new VehicleAvailabilityRule();
  private readonly conflictRule = new ScheduleConflictRule();
  private readonly weatherRule = new WeatherLessonRule();

  constructor(
    private readonly deps: {
      students: StudentRepository;
      instructors: InstructorRepository;
      vehicles: VehicleRepository;
      lessons: PracticalLessonRepository;
      maintenances: MaintenanceRepository;
      weather: WeatherGateway;
      /** Chamado após remarcar em lote (alagamento) para avisar os alunos; falha aqui nunca derruba o fluxo. */
      /** Opcional: política do cliente — probabilidade de chuva (%) a partir da qual aula de moto é bloqueada. */
      rainProbabilityBlockMotorcycle?: () => Promise<number>;
      onLessonsRescheduled?: (lessons: readonly PracticalLessonRecord[], reason: string) => Promise<void>;
    },
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(input: SchedulePracticalLessonInput): Promise<PracticalLessonDto> {
    const validated = await this.validate(input);
    const draft: PracticalLessonDraft = {
      studentId: input.studentId,
      instructorId: input.instructorId,
      vehicleId: input.vehicleId,
      category: input.category,
      period: validated.period,
      status: LessonStatus.Scheduled,
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      weather: {
        condition: validated.forecast.condition,
        rainProbabilityPercent: validated.forecast.rainProbabilityPercent,
        floodRisk: validated.forecast.floodRisk,
      },
    };
    const saved = await this.deps.lessons.save(draft);
    return { ...toPracticalLessonDto(saved), weatherWarning: validated.weatherWarning };
  }

  /**
   * Aplica RN-01..RN-08 e devolve os dados necessários para persistir a aula.
   * Público para que a remarcação reutilize exatamente as mesmas validações.
   */
  async validate(input: SchedulePracticalLessonInput): Promise<ValidatedPracticalLesson> {
    const period = new DateRange(input.startAt, input.endAt);
    const student = await this.deps.students.findById(input.studentId);
    if (!student) throw new NotFoundError('Aluno não encontrado.', { studentId: input.studentId });
    const instructor = await this.deps.instructors.findById(input.instructorId);
    if (!instructor) throw new NotFoundError('Instrutor não encontrado.', { instructorId: input.instructorId });
    if (!instructor.active) {
      throw new BusinessRuleError('Instrutor inativo não pode receber aulas.', { code: 'INSTRUCTOR_INACTIVE' });
    }
    const vehicle = await this.deps.vehicles.findById(input.vehicleId);
    if (!vehicle) throw new NotFoundError('Veículo não encontrado.', { vehicleId: input.vehicleId });

    // RN-01
    this.theoryPrerequisite.evaluate({
      processType: student.habilitationProcessType,
      theoryExamApproved: student.theoryExamApproved,
      learningLicenseIssued: student.learningLicenseIssued,
    });
    // RN-02 is enforced by entity shape/single ids; RN-03
    this.categoryRule.evaluate({
      instructorCategories: instructor.authorizedCategories,
      vehicleCategory: vehicle.category,
      lessonCategory: input.category,
    });
    // RN-04/RN-10
    const openMaintenances = await this.deps.maintenances.listOpenByVehicle(vehicle.id, input.startAt);
    this.availabilityRule.evaluate({
      vehicleStatus: vehicle.status,
      openMaintenances,
      at: input.startAt,
    });
    // RN-05
    const [instructorLessons, vehicleLessons, studentLessons] = await Promise.all([
      this.deps.lessons.listByInstructorAndPeriod(input.instructorId, period),
      this.deps.lessons.listByVehicleAndPeriod(input.vehicleId, period),
      this.deps.lessons.listByStudentAndPeriod(input.studentId, period),
    ]);
    this.conflictRule.evaluate({
      period,
      instructorLessons,
      vehicleLessons,
      studentLessons,
      ...(input.ignoreLessonId !== undefined ? { ignoreLessonId: input.ignoreLessonId } : {}),
    });

    // RN-06, RN-07, RN-08
    const forecast = await this.deps.weather.getForecast({
      date: input.startAt,
      latitude: input.latitude,
      longitude: input.longitude,
    });
    const weatherDecision = this.weatherRule.evaluate({
      category: input.category,
      condition: forecast.condition,
      rainProbabilityPercent: forecast.rainProbabilityPercent,
      floodRisk: forecast.floodRisk,
    });
    if (weatherDecision.blocked && weatherDecision.requiresRescheduleAll) {
      await this.rescheduleAllLessonsInPeriod(
        period,
        weatherDecision.reason ?? 'Remarcação por risco de alagamento.',
        input.actorUserId,
      );
      throw new BusinessRuleError(weatherDecision.reason ?? 'Aulas remarcadas por risco de alagamento.', {
        code: 'WEATHER_FLOOD_RESCHEDULE',
      });
    }
    if (weatherDecision.blocked) {
      throw new BusinessRuleError(weatherDecision.reason ?? 'Agendamento bloqueado por condição climática.', {
        code: 'WEATHER_BLOCKED',
        condition: forecast.condition,
        rainProbabilityPercent: forecast.rainProbabilityPercent,
      });
    }

    if (input.category === CategoryCode.A && this.deps.rainProbabilityBlockMotorcycle) {
      const threshold = await this.deps.rainProbabilityBlockMotorcycle();
      if (forecast.rainProbabilityPercent >= threshold && forecast.condition !== WeatherCondition.Unknown) {
        throw new BusinessRuleError(
          `Probabilidade de chuva de ${forecast.rainProbabilityPercent}% (limite da autoescola: ${threshold}%). Aula de moto bloqueada (RN-06).`,
          {
            code: 'WEATHER_BLOCKED',
            condition: forecast.condition,
            rainProbabilityPercent: forecast.rainProbabilityPercent,
          },
        );
      }
    }

    // ADR-005: sem previsão, só aula de moto exige confirmação explícita; as demais seguem com aviso.
    let weatherWarning: string | null = null;
    if (forecast.condition === WeatherCondition.Unknown) {
      weatherWarning = 'Previsão do tempo indisponível: a aula foi validada sem consulta ao clima.';
      if (input.category === CategoryCode.A && input.confirmWeatherUnavailable !== true) {
        throw new BusinessRuleError(
          'Sem conexão: previsão indisponível. Aulas de moto exigem confirmação explícita para seguir sem consultar o clima.',
          { code: 'WEATHER_UNAVAILABLE_CONFIRMATION_REQUIRED' },
        );
      }
    }

    return { student, instructor, vehicle, period, forecast, weatherWarning };
  }

  /** RN-07: remarca em lote as aulas agendadas/em andamento do período, com histórico. */
  async rescheduleAllLessonsInPeriod(
    period: DateRange,
    reason: string,
    actorUserId?: string,
  ): Promise<void> {
    const lessons = await this.deps.lessons.listByPeriod(period);
    const affected = lessons.filter(
      (l) => l.status === LessonStatus.Scheduled || l.status === LessonStatus.InProgress,
    );
    if (affected.length === 0) return;

    const changedAt = this.now();
    const updated: PracticalLessonRecord[] = affected.map((l) => ({
      ...l,
      status: LessonStatus.Rescheduled,
      notes: reason,
    }));
    const history: LessonStatusHistoryEntry[] = affected.map((l) => ({
      lessonId: l.id,
      from: l.status,
      to: LessonStatus.Rescheduled,
      reason,
      ...(actorUserId !== undefined ? { changedByUserId: actorUserId } : {}),
      changedAt,
    }));
    await this.deps.lessons.saveMany(updated, history);
    try {
      await this.deps.onLessonsRescheduled?.(updated, reason);
    } catch {
      // Notificação é efeito colateral: o agendamento/remarcação já foi persistido.
    }
  }
}

export class EnrollTheoryClassService {
  private readonly capacityRule = new TheoryClassCapacityRule();

  constructor(private readonly theoryClasses: TheoryClassRepository) {}

  async execute(input: EnrollTheoryClassInput): Promise<void> {
    const theoryClass = await this.theoryClasses.findById(input.theoryClassId);
    if (!theoryClass) throw new NotFoundError('Turma teórica não encontrada.', { theoryClassId: input.theoryClassId });

    const capacity = Math.min(theoryClass.capacity, FEDERAL_FLOOR.theoryClassMaxStudents);
    // RN-09
    this.capacityRule.evaluate({ enrolledCount: theoryClass.enrolledStudentIds.length, capacity });
    if (theoryClass.enrolledStudentIds.includes(input.studentId)) {
      throw new BusinessRuleError('Aluno já matriculado nesta turma teórica.', { studentId: input.studentId });
    }
    await this.theoryClasses.save({
      ...theoryClass,
      enrolledStudentIds: [...theoryClass.enrolledStudentIds, input.studentId],
    });
  }
}

export class OpenMaintenanceService {
  constructor(
    private readonly deps: {
      vehicles: VehicleRepository;
      maintenances: MaintenanceRepository;
      saveVehicleStatus: (vehicleId: string, status: VehicleStatus) => Promise<void>;
      createMaintenance: (input: OpenMaintenanceInput & { status: MaintenanceStatus }) => Promise<void>;
    },
  ) {}

  async execute(input: OpenMaintenanceInput): Promise<void> {
    const vehicle = await this.deps.vehicles.findById(input.vehicleId);
    if (!vehicle) throw new NotFoundError('Veículo não encontrado.', { vehicleId: input.vehicleId });
    const period = new DateRange(input.startAt, input.endAt);
    // RN-10
    await this.deps.createMaintenance({ ...input, status: MaintenanceStatus.InProgress });
    await this.deps.saveVehicleStatus(vehicle.id, VehicleStatus.Maintenance);
    void period; // period validated by DateRange
  }
}

export class LessonReminderService {
  constructor(
    private readonly lessons: PracticalLessonRepository,
    private readonly clock: Clock,
  ) {}

  async listRemindersForNextDay(): Promise<ReminderCandidateDto[]> {
    // RN-11
    const now = this.clock.now();
    const start = new Date(now.getTime());
    start.setUTCDate(start.getUTCDate() + 1);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start.getTime());
    end.setUTCDate(end.getUTCDate() + 1);
    const lessons = await this.lessons.listScheduledBetween(start, end);
    return lessons
      .filter((l) => l.status === LessonStatus.Scheduled)
      .map((l) => {
        const notifyAt = new Date(l.period.startAt.getTime() - 24 * 60 * 60 * 1000);
        return {
          lessonId: l.id,
          studentId: l.studentId,
          startAt: l.period.startAt.toISOString(),
          notifyAt: notifyAt.toISOString(),
        };
      });
  }
}

export class StudentReportService {
  constructor(
    private readonly deps: {
      students: StudentRepository;
      lessons: PracticalLessonRepository;
      theoryClasses: TheoryClassRepositoryList;
      evaluations: StudentEvaluationRepository;
    },
  ) {}

  async execute(studentId: string): Promise<StudentReportDto> {
    const student = await this.deps.students.findById(studentId);
    if (!student) throw new NotFoundError('Aluno não encontrado.', { studentId });
    const [lessons, evaluations, theoryEnrollmentsCount] = await Promise.all([
      this.deps.lessons.listByStudent(studentId),
      this.deps.evaluations.listByStudent(studentId),
      this.deps.theoryClasses.countEnrollmentsByStudent(studentId),
    ]);
    const completed = lessons.filter((l) => l.status === LessonStatus.Completed).length;
    const cancelled = lessons.filter((l) => l.status === LessonStatus.Cancelled).length;
    const scheduled = lessons.filter((l) => l.status === LessonStatus.Scheduled).length;
    // RN-12
    return {
      studentId,
      practicalLessons: { total: lessons.length, completed, cancelled, scheduled },
      theoryEnrollments: { total: theoryEnrollmentsCount },
      evaluations: evaluations.map((e) => ({
        id: e.id,
        score: e.score,
        notes: e.notes,
        evaluatedAt: e.evaluatedAt.toISOString(),
      })),
      notes: evaluations.flatMap((e) => (e.notes ? [e.notes] : [])),
    };
  }
}

export interface TheoryClassRepositoryList extends TheoryClassRepository {
  countEnrollmentsByStudent(studentId: string): Promise<number>;
}

export class ProcessEligibilityService {
  canSchedulePractical(input: {
    processType: HabilitationProcessType;
    theoryExamApproved: boolean;
    learningLicenseIssued: boolean;
  }): void {
    new TheoryPrerequisiteRule().evaluate(input);
  }

  requiredPracticalHours(processType: HabilitationProcessType): number {
    return practicalHoursRequiredForProcess(processType);
  }

  isWeatherBlockedForMoto(condition: WeatherCondition): boolean {
    return condition === WeatherCondition.Rain || condition === WeatherCondition.HeavyRain;
  }
}

export const DomainConstants = { FEDERAL_FLOOR };

export * from './auth/AuthService';
export * from './users/UserAdminService';
export * from './students/StudentAdminService';
export * from './instructors/InstructorAdminService';
export * from './vehicles/VehicleAdminService';
export * from './categories/CategoryAdminService';
export * from './maintenances/MaintenanceAdminService';
