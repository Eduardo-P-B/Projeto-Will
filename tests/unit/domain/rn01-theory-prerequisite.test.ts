import { describe, expect, it } from 'vitest';
import { HabilitationProcessType } from '../../../src/main/domain/enums';
import { BusinessRuleError } from '../../../src/main/domain/errors';
import { TheoryPrerequisiteRule } from '../../../src/main/domain/rules';

describe('RN-01 - pré-requisito teórico para aula prática', () => {
  const rule = new TheoryPrerequisiteRule();

  it('bloqueia primeira habilitação A/B sem exame teórico aprovado', () => {
    expect(() =>
      rule.evaluate({
        processType: HabilitationProcessType.FirstHabilitationB,
        theoryExamApproved: false,
        learningLicenseIssued: false,
      }),
    ).toThrow(BusinessRuleError);
  });

  it('bloqueia primeira habilitação A/B com exame aprovado mas sem Licença de Aprendizagem', () => {
    expect(() =>
      rule.evaluate({
        processType: HabilitationProcessType.FirstHabilitationA,
        theoryExamApproved: true,
        learningLicenseIssued: false,
      }),
    ).toThrow('Licença de Aprendizagem não expedida');
  });

  it('permite primeira habilitação A/B com exame aprovado e Licença de Aprendizagem', () => {
    expect(() =>
      rule.evaluate({
        processType: HabilitationProcessType.FirstHabilitationAB,
        theoryExamApproved: true,
        learningLicenseIssued: true,
      }),
    ).not.toThrow();
  });

  it('não bloqueia adição de categoria por falta de etapa teórica', () => {
    expect(() =>
      rule.evaluate({
        processType: HabilitationProcessType.AdditionB,
        theoryExamApproved: false,
        learningLicenseIssued: false,
      }),
    ).not.toThrow();
  });

  it('não bloqueia mudança C/D/E por falta de etapa teórica', () => {
    expect(() =>
      rule.evaluate({
        processType: HabilitationProcessType.ChangeC,
        theoryExamApproved: false,
        learningLicenseIssued: false,
      }),
    ).not.toThrow();
  });
});
