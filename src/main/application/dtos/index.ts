import type { CategoryCode, HabilitationProcessType } from '../../domain/enums';
import type { PracticalLessonDto } from '../../../shared/dto';

export type { PracticalLessonDto };

/**
 * Entrada interna do serviço de domínio de agendamento.
 * O `id` não faz parte do contrato: o banco gera a chave e o repositório devolve
 * o registro persistido. A resolução de `categoryId` → `CategoryCode` ocorre no
 * caso de uso, nunca no handler IPC.
 */
export interface SchedulePracticalLessonInput {
  studentId: string;
  instructorId: string;
  vehicleId: string;
  category: CategoryCode;
  startAt: Date;
  endAt: Date;
  notes?: string;
  latitude?: number;
  longitude?: number;
  /** Usuário responsável (auditoria do histórico em remarcações automáticas). */
  actorUserId?: string;
  /** Aula a ignorar na checagem de conflito (usado na remarcação). */
  ignoreLessonId?: string;
  /** Confirmação explícita para aula de moto quando a previsão do tempo está indisponível (ADR-005). */
  confirmWeatherUnavailable?: boolean;
}

export interface ReschedulePracticalLessonInput {
  id: string;
  startAt: Date;
  endAt: Date;
  reason?: string;
  actorUserId?: string;
  latitude?: number;
  longitude?: number;
  confirmWeatherUnavailable?: boolean;
}

export interface EnrollTheoryClassInput {
  theoryClassId: string;
  studentId: string;
}

export interface OpenMaintenanceInput {
  id: string;
  vehicleId: string;
  startAt: Date;
  endAt: Date;
  reason?: string;
}

export interface StudentReportDto {
  studentId: string;
  practicalLessons: {
    total: number;
    completed: number;
    cancelled: number;
    scheduled: number;
  };
  theoryEnrollments: {
    total: number;
  };
  evaluations: Array<{
    id: string;
    score?: number;
    notes?: string;
    evaluatedAt: string;
  }>;
  notes: string[];
}

export interface ReminderCandidateDto {
  lessonId: string;
  studentId: string;
  startAt: string;
  notifyAt: string;
}

export interface ProcessTypeInput {
  processType: HabilitationProcessType;
}
