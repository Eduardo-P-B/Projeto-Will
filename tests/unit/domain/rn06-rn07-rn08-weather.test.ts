import { describe, expect, it } from 'vitest';
import { CategoryCode, WeatherCondition } from '../../../src/main/domain/enums';
import { WeatherLessonRule } from '../../../src/main/domain/rules';

describe('RN-06/RN-07/RN-08 - regras climáticas', () => {
  const rule = new WeatherLessonRule();

  it('RN-06: bloqueia aula de moto em chuva', () => {
    const result = rule.evaluate({ category: CategoryCode.A, condition: WeatherCondition.Rain });
    expect(result.blocked).toBe(true);
    expect(result.requiresRescheduleAll).toBe(false);
  });

  it('RN-06: permite aula de carro em chuva', () => {
    const result = rule.evaluate({ category: CategoryCode.B, condition: WeatherCondition.Rain });
    expect(result.blocked).toBe(false);
  });

  it('RN-07: chuva forte/alagamento remarca todas as aulas do período', () => {
    const result = rule.evaluate({ category: CategoryCode.B, condition: WeatherCondition.FloodRisk, floodRisk: true });
    expect(result.blocked).toBe(true);
    expect(result.requiresRescheduleAll).toBe(true);
  });

  it('RN-08: decisão é baseada na previsão fornecida (condição limpa permite)', () => {
    const result = rule.evaluate({ category: CategoryCode.A, condition: WeatherCondition.Clear, rainProbabilityPercent: 0, floodRisk: false });
    expect(result.blocked).toBe(false);
  });
});
