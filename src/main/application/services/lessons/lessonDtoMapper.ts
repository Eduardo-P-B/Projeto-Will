import type { PracticalLessonDto } from '../../../../shared/dto';
import type { PracticalLessonDetailRecord } from '../../../domain/repositories';

/** Converte a projeção persistida (com nomes/placa) no DTO público da borda IPC. */
export function toPracticalLessonDto(record: PracticalLessonDetailRecord): PracticalLessonDto {
  return {
    id: record.id,
    studentId: record.studentId,
    studentName: record.studentName,
    instructorId: record.instructorId,
    instructorName: record.instructorName,
    vehicleId: record.vehicleId,
    vehiclePlate: record.vehiclePlate,
    categoryId: record.categoryId,
    categoryCode: record.category,
    startAt: record.period.startAt.toISOString(),
    endAt: record.period.endAt.toISOString(),
    status: record.status,
    notes: record.notes ?? null,
    rescheduledFromId: record.rescheduledFromId ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
