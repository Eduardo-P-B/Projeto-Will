import { describe, expect, it } from 'vitest';
import { MaintenanceStatus, VehicleStatus } from '../../../src/main/domain/enums';
import { Maintenance } from '../../../src/main/domain/entities';
import { VehicleAvailabilityRule } from '../../../src/main/domain/rules';
import { DateRange } from '../../../src/main/domain/value-objects';

describe('RN-10 - manutenção reflete disponibilidade', () => {
  it('manutenção em andamento bloqueia disponibilidade', () => {
    const rule = new VehicleAvailabilityRule();
    expect(() =>
      rule.evaluate({
        vehicleStatus: VehicleStatus.Available,
        at: new Date('2026-11-26T10:00:00Z'),
        openMaintenances: [
          {
            id: 'm1',
            vehicleId: 'v1',
            status: MaintenanceStatus.InProgress,
            period: new DateRange(new Date('2026-11-26T09:00:00Z'), new Date('2026-11-26T11:00:00Z')),
          },
        ],
      }),
    ).toThrow('indisponível');
  });

  it('manutenção concluída não bloqueia', () => {
    const maintenance = new Maintenance({
      id: 'm1',
      vehicleId: 'v1',
      status: MaintenanceStatus.Completed,
      period: new DateRange(new Date('2026-11-26T09:00:00Z'), new Date('2026-11-26T11:00:00Z')),
    });
    expect(maintenance.blocksAvailability(new Date('2026-11-26T10:00:00Z'))).toBe(false);
  });
});
