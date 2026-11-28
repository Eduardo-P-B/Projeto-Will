import { BusinessRuleError, ConflictError } from '../errors';
import {
  CategoryCode,
  type HabilitationProcessType,
  LessonStatus,
  MaintenanceStatus,
  VehicleStatus,
  WeatherCondition,
} from '../enums';
import { FEDERAL_FLOOR, isFirstHabilitationAB } from '../legislation/federalFloor';
import type { MaintenanceRecord, PracticalLessonRecord } from '../repositories';
import type { DateRange } from '../value-objects';

export class TheoryPrerequisiteRule {
  evaluate(input: {
    processType: HabilitationProcessType;
    theoryExamApproved: boolean;
    learningLicenseIssued: boolean;
  }): void {
    // RN-01: only first habilitation A/B/AB requires theory exam approved + LA issued.
    if (!isFirstHabilitationAB(input.processType)) {
      return;
    }
    if (!input.theoryExamApproved) {
      throw new BusinessRuleError(
        'Aluno sem aprovação no exame teórico. É necessária aprovação no exame teórico (Res. CONTRAN 1.020/2025, arts. 33-34).',
        { code: 'THEORY_EXAM_NOT_APPROVED' },
      );
    }
    if (!input.learningLicenseIssued) {
      throw new BusinessRuleError(
        'Licença de Aprendizagem não expedida. É necessária Licença de Aprendizagem válida (Res. CONTRAN 1.020/2025, art. 35).',
        { code: 'LEARNING_LICENSE_NOT_ISSUED' },
      );
    }
  }
}

export class LessonCategoryRule {
  evaluate(input: { instructorCategories: readonly CategoryCode[]; vehicleCategory: CategoryCode; lessonCategory: CategoryCode }): void {
    if (!input.instructorCategories.includes(input.lessonCategory)) {
      throw new BusinessRuleError('Instrutor não habilitado para a categoria desta aula.', {
        code: 'INSTRUCTOR_CATEGORY_MISMATCH',
        category: input.lessonCategory,
      });
    }
    if (input.vehicleCategory !== input.lessonCategory) {
      throw new BusinessRuleError('Veículo incompatível com a categoria da aula.', {
        code: 'VEHICLE_CATEGORY_MISMATCH',
        vehicleCategory: input.vehicleCategory,
        lessonCategory: input.lessonCategory,
      });
    }
  }
}

export class VehicleAvailabilityRule {
  evaluate(input: {
    vehicleStatus: VehicleStatus;
    openMaintenances: readonly MaintenanceRecord[];
    at: Date;
  }): void {
    if (input.vehicleStatus === VehicleStatus.Inactive) {
      throw new BusinessRuleError('Veículo inativo não pode ser agendado.', {
        code: 'VEHICLE_INACTIVE',
      });
    }
    const inMaintenance =
      input.vehicleStatus === VehicleStatus.Maintenance ||
      input.openMaintenances.some((m) => {
        if (m.status === MaintenanceStatus.Completed || m.status === MaintenanceStatus.Cancelled) return false;
        const t = input.at.getTime();
        return t >= m.period.startAt.getTime() && t < m.period.endAt.getTime();
      });
    if (inMaintenance) {
      throw new BusinessRuleError('Veículo indisponível para agendamento devido à manutenção.', {
        code: 'VEHICLE_UNAVAILABLE_MAINTENANCE',
      });
    }
  }
}

export class ScheduleConflictRule {
  evaluate(input: {
    period: DateRange;
    instructorLessons: readonly PracticalLessonRecord[];
    vehicleLessons: readonly PracticalLessonRecord[];
    studentLessons: readonly PracticalLessonRecord[];
    ignoreLessonId?: string;
  }): void {
    const conflicts = (lessons: readonly PracticalLessonRecord[]) =>
      lessons.filter(
        (l) =>
          l.id !== input.ignoreLessonId &&
          l.status !== LessonStatus.Cancelled &&
          l.status !== LessonStatus.Rescheduled &&
          l.period.overlaps(input.period),
      );

    const instructorConflicts = conflicts(input.instructorLessons);
    if (instructorConflicts.length > 0) {
      throw new ConflictError('Conflito de horário para o instrutor.', {
        code: 'SCHEDULE_CONFLICT_INSTRUCTOR',
        conflicts: instructorConflicts.map((l) => l.id),
      });
    }
    const vehicleConflicts = conflicts(input.vehicleLessons);
    if (vehicleConflicts.length > 0) {
      throw new ConflictError('Conflito de horário para o veículo.', {
        code: 'SCHEDULE_CONFLICT_VEHICLE',
        conflicts: vehicleConflicts.map((l) => l.id),
      });
    }
    const studentConflicts = conflicts(input.studentLessons);
    if (studentConflicts.length > 0) {
      throw new ConflictError('Conflito de horário para o aluno.', {
        code: 'SCHEDULE_CONFLICT_STUDENT',
        conflicts: studentConflicts.map((l) => l.id),
      });
    }
  }
}

export class WeatherLessonRule {
  evaluate(input: {
    category: CategoryCode;
    condition: WeatherCondition;
    rainProbabilityPercent?: number;
    floodRisk?: boolean;
  }): { blocked: boolean; requiresRescheduleAll: boolean; reason?: string } {
    const rainy = input.condition === WeatherCondition.Rain || input.condition === WeatherCondition.HeavyRain;
    const flood = input.condition === WeatherCondition.FloodRisk || input.floodRisk === true;
    if (flood) {
      return {
        blocked: true,
        requiresRescheduleAll: true,
        reason: 'Chuva forte com risco de alagamento: todas as aulas do período devem ser remarcadas (RN-07).',
      };
    }
    if (input.category === CategoryCode.A && rainy) {
      return {
        blocked: true,
        requiresRescheduleAll: false,
        reason: 'Aula de moto não pode ocorrer em caso de chuva (RN-06).',
      };
    }
    return { blocked: false, requiresRescheduleAll: false };
  }
}

export class TheoryClassCapacityRule {
  evaluate(input: { enrolledCount: number; capacity?: number }): void {
    const max = input.capacity ?? FEDERAL_FLOOR.theoryClassMaxStudents;
    if (max > FEDERAL_FLOOR.theoryClassMaxStudents) {
      // capacity above federal default is allowed only if explicitly configured; but rule enforces max.
    }
    if (input.enrolledCount >= max) {
      throw new BusinessRuleError('Turma teórica lotada. Capacidade máxima de 15 alunos atingida.', {
        code: 'THEORY_CLASS_FULL',
        max,
      });
    }
  }
}
