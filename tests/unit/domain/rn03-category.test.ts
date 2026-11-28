import { describe, expect, it } from 'vitest';
import { CategoryCode } from '../../../src/main/domain/enums';
import { BusinessRuleError } from '../../../src/main/domain/errors';
import { LessonCategoryRule } from '../../../src/main/domain/rules';

describe('RN-03 - compatibilidade de categoria', () => {
  const rule = new LessonCategoryRule();

  it('bloqueia instrutor não habilitado para a categoria', () => {
    expect(() =>
      rule.evaluate({
        instructorCategories: [CategoryCode.B],
        vehicleCategory: CategoryCode.A,
        lessonCategory: CategoryCode.A,
      }),
    ).toThrow(BusinessRuleError);
  });

  it('bloqueia veículo de categoria diferente da aula', () => {
    expect(() =>
      rule.evaluate({
        instructorCategories: [CategoryCode.A, CategoryCode.B],
        vehicleCategory: CategoryCode.B,
        lessonCategory: CategoryCode.A,
      }),
    ).toThrow('Veículo incompatível');
  });

  it('permite quando instrutor e veículo são compatíveis', () => {
    expect(() =>
      rule.evaluate({
        instructorCategories: [CategoryCode.A],
        vehicleCategory: CategoryCode.A,
        lessonCategory: CategoryCode.A,
      }),
    ).not.toThrow();
  });
});
