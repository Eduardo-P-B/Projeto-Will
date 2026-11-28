import { describe, expect, it } from 'vitest';
import { MaintenanceStatus, VehicleStatus } from '../../../src/main/domain/enums';
import { BusinessRuleError } from '../../../src/main/domain/errors';
import { VehicleAvailabilityRule } from '../../../src/main/domain/rules';
import { DateRange } from '../../../src/main/domain/value-objects';

describe('RN-04 - veículo disponível para agendamento', () => {
  const rule = new VehicleAvailabilityRule();

  it('bloqueia veículo inativo', () => {
    expect(() =>
      rule.evaluate({ vehicleStatus: VehicleStatus.Inactive, openMaintenances: [], at: new Date() }),
    ).toThrow(BusinessRuleError);
  });

  it('bloqueia veículo em manutenção', () => {
    expect(() =>
      rule.evaluate({
        vehicleStatus: VehicleStatus.Maintenance,
        openMaintenances: [],
        at: new Date('2026-11-26T10:00:00Z'),
      }),
    ).toThrow('indisponível');
  });

  it('bloqueia quando há manutenção aberta no período', () => {
    expect(() =>
      rule.evaluate({
        vehicleStatus: VehicleStatus.Available,
        openMaintenances: [
          {
            id: 'm1',
            vehicleId: 'v1',
            status: MaintenanceStatus.InProgress,
            period: new DateRange(new Date('2026-11-26T09:00:00Z'), new Date('2026-11-26T12:00:00Z')),
          },
        ],
        at: new Date('2026-11-26T10:00:00Z'),
      }),
    ).toThrow(BusinessRuleError);
  });

  it('permite veículo disponível sem manutenção aberta', () => {
    expect(() =>
      rule.evaluate({ vehicleStatus: VehicleStatus.Available, openMaintenances: [], at: new Date() }),
    ).not.toThrow();
  });
});
