import { CategoryCode, HabilitationProcessType } from '../enums';

/**
 * Piso legal federal (ADR-009). Não editável pela UI; configurações só podem endurecer.
 * Não incluir números revogados da Res. 789/2020 como regra (45h, 20h, 90%, 12 meses).
 */
export const FEDERAL_FLOOR = {
  theoryExam: {
    questions: 30,
    minCorrect: 20,
    durationMinutes: 60,
    maxAttempts: null as number | null,
  },
  practicalMinHours: {
    [CategoryCode.A]: 2,
    [CategoryCode.B]: 2,
    [CategoryCode.AB]: 4,
    [CategoryCode.C]: 10,
    [CategoryCode.D]: 10,
    [CategoryCode.E]: 10,
    [CategoryCode.ACC]: 0,
  } satisfies Record<CategoryCode, number>,
  theoryClassMaxStudents: 15,
  processValidityMonths: null as number | null,
} as const;

export function isFirstHabilitationAB(processType: HabilitationProcessType): boolean {
  return (
    processType === HabilitationProcessType.FirstHabilitationA ||
    processType === HabilitationProcessType.FirstHabilitationB ||
    processType === HabilitationProcessType.FirstHabilitationAB
  );
}

/**
 * Deriva o tipo de processo de habilitação a partir da categoria desejada do aluno.
 *
 * LIMITAÇÃO CONHECIDA (Etapa 2A): `students` ainda não possui uma coluna própria de
 * processo (`habilitation_process_type`). Até a Etapa 1B, a derivação usa
 * `students.desired_category_id` + `categories.code`, assumindo primeira habilitação
 * para A/B/AB e mudança de categoria para C/D/E. Quando `desired_category_id` é NULL,
 * assume-se `FIRST_HABILITATION_B` (fluxo mais comum) para não liberar aula prática
 * sem etapa teórica. Esta heurística deve ser substituída pelo campo próprio.
 */
export function deriveHabilitationProcessType(
  categoryCode: string | null | undefined,
): HabilitationProcessType {
  switch ((categoryCode ?? '').trim().toUpperCase()) {
    case CategoryCode.A:
      return HabilitationProcessType.FirstHabilitationA;
    case CategoryCode.B:
      return HabilitationProcessType.FirstHabilitationB;
    case CategoryCode.AB:
      return HabilitationProcessType.FirstHabilitationAB;
    case CategoryCode.C:
      return HabilitationProcessType.ChangeC;
    case CategoryCode.D:
      return HabilitationProcessType.ChangeD;
    case CategoryCode.E:
      return HabilitationProcessType.ChangeE;
    case CategoryCode.ACC:
      return HabilitationProcessType.ACC;
    default:
      return HabilitationProcessType.FirstHabilitationB;
  }
}

export function practicalHoursRequiredForProcess(
  processType: HabilitationProcessType,
): number {
  switch (processType) {
    case HabilitationProcessType.FirstHabilitationA:
    case HabilitationProcessType.AdditionA:
      return FEDERAL_FLOOR.practicalMinHours[CategoryCode.A];
    case HabilitationProcessType.FirstHabilitationB:
    case HabilitationProcessType.AdditionB:
      return FEDERAL_FLOOR.practicalMinHours[CategoryCode.B];
    case HabilitationProcessType.FirstHabilitationAB:
      return FEDERAL_FLOOR.practicalMinHours[CategoryCode.AB];
    case HabilitationProcessType.ChangeC:
      return FEDERAL_FLOOR.practicalMinHours[CategoryCode.C];
    case HabilitationProcessType.ChangeD:
      return FEDERAL_FLOOR.practicalMinHours[CategoryCode.D];
    case HabilitationProcessType.ChangeE:
      return FEDERAL_FLOOR.practicalMinHours[CategoryCode.E];
    case HabilitationProcessType.ACC:
      return FEDERAL_FLOOR.practicalMinHours[CategoryCode.ACC];
  }
}
