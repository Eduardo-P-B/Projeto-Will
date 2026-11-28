import { MaintenanceStatus, VehicleStatus } from '../../../domain/enums';

/** Recorte mínimo de uma manutenção necessário para decidir disponibilidade. */
export interface MaintenanceWindow {
  readonly status: MaintenanceStatus;
  readonly startAt: Date;
  readonly endAt: Date | null;
}

/**
 * Política de disponibilidade de veículo por manutenção (RN-04/RN-10).
 *
 * A disponibilidade é decidida **por período**: uma manutenção aberta cobre o instante
 * quando `startAt <= at` e (`endAt` nulo ou `endAt > at`). Manutenções concluídas ou
 * canceladas nunca bloqueiam.
 */
export class MaintenanceAvailabilityPolicy {
  isOpenAt(maintenance: MaintenanceWindow, at: Date): boolean {
    if (
      maintenance.status === MaintenanceStatus.Completed ||
      maintenance.status === MaintenanceStatus.Cancelled
    ) {
      return false;
    }
    const time = at.getTime();
    if (maintenance.startAt.getTime() > time) return false;
    if (maintenance.endAt !== null && maintenance.endAt.getTime() <= time) return false;
    return true;
  }

  /**
   * Status que o veículo deve assumir depois da escrita da manutenção.
   * `null` significa "não alterar" (nenhuma manutenção aberta interfere na disponibilidade atual).
   */
  resolveVehicleStatus(input: {
    readonly currentVehicleStatus: VehicleStatus | null;
    /** A manutenção recém-gravada/atualizada cobre o instante `now`. */
    readonly subjectOpenAt: boolean;
    /** A manutenção, antes da escrita, cobria o instante `now`. */
    readonly wasOpenAt: boolean;
    /** Outras manutenções abertas cobrindo `now` (a própria é excluída). */
    readonly openOtherCount: number;
  }): VehicleStatus | null {
    // RN-10: manutenção nunca reativa nem sobrescreve veículo inativo.
    if (input.currentVehicleStatus === null) return null;
    if (input.currentVehicleStatus === VehicleStatus.Inactive) return null;

    if (input.openOtherCount > 0 || input.subjectOpenAt) return VehicleStatus.Maintenance;
    if (input.wasOpenAt) return VehicleStatus.Available;
    return null;
  }
}
