import { describe, expect, it, vi } from 'vitest';
import {
  TheoryAdminService,
  localDateKey,
} from '../../../src/main/application/services/theory/TheoryAdminService';
import { LookupService } from '../../../src/main/application/services/lookups/LookupService';
import { HabilitationProcessType } from '../../../src/main/domain/enums';
import {
  BusinessRuleError,
  ConflictError,
  ExternalApiError,
  NotFoundError,
  ValidationError,
} from '../../../src/main/domain/errors';
import type {
  CategoryAdminRecord,
  LearningLicenseAdminRecord,
  TheoryAdminRepository,
  TheoryClassAdminRecord,
  TheoryExamAdminRecord,
} from '../../../src/main/domain/repositories';
import {
  fakeInstructorRepository,
  fakeStudentRepository,
  makeInstructor,
  makeStudent,
} from '../helpers/fakes';

const NOW = new Date('2026-11-27T12:00:00Z');

const baseClass: TheoryClassAdminRecord = {
  id: 'c1',
  instructorId: 'i1',
  instructorName: 'Instrutor',
  subject: 'Legislação',
  startAt: new Date('2026-12-02T13:00:00Z'),
  endAt: new Date('2026-12-02T15:00:00Z'),
  capacity: 15,
  enrolledCount: 3,
  status: 'scheduled',
  location: null,
  notes: null,
  createdAt: NOW,
  updatedAt: NOW,
};

function fakeRepo(overrides: Partial<TheoryAdminRepository> = {}): TheoryAdminRepository {
  const page = <T>(items: T[]) => ({
    items,
    page: 1,
    pageSize: 10,
    total: items.length,
    totalPages: 1,
  });
  return {
    listClasses: async () => page([baseClass]),
    findClassById: async () => baseClass,
    createClass: async (i) => ({ ...baseClass, ...i, id: 'c-new', enrolledCount: 0 }),
    updateClass: async (i) => ({ ...baseClass, ...i }) as TheoryClassAdminRecord,
    listEnrollments: async () => [],
    enroll: async (classId, studentId) => ({
      id: 'e1',
      theoryClassId: classId,
      studentId,
      studentName: 'Aluno',
      attendanceStatus: 'enrolled' as never,
      enrolledAt: NOW,
    }),
    unenroll: async () => true,
    countEnrollmentsByStudent: async () => 0,
    setAttendance: async () => null,
    listExams: async () => page<TheoryExamAdminRecord>([]),
    findExamById: async () => ({ id: 'x1' }) as TheoryExamAdminRecord,
    countExamAttempts: async () => 0,
    createExam: async (i) =>
      ({
        ...i,
        id: 'x-new',
        studentName: 'Aluno',
        approvedAt: i.approved ? i.takenAt : null,
      }) as TheoryExamAdminRecord,
    updateExam: async () => null,
    deleteExam: async () => true,
    examHasLicense: async () => false,
    listLicenses: async () => page<LearningLicenseAdminRecord>([]),
    findLicenseById: async () => null,
    findLatestApprovedExamId: async () => 'x9',
    hasActiveLicense: async () => false,
    createLicense: async (i) =>
      ({
        ...i,
        id: 'lic-new',
        studentName: 'Aluno',
        categoryCode: 'B',
      }) as LearningLicenseAdminRecord,
    updateLicense: async () => null,
    ...overrides,
  };
}

const categoryB: CategoryAdminRecord = {
  id: '2',
  code: 'B',
  name: 'B',
  description: null,
  isActive: true,
  createdAt: NOW,
  updatedAt: NOW,
};

function build(
  options: {
    repo?: Partial<TheoryAdminRepository>;
    holidays?: Array<{ date: string; name: string }> | Error;
    student?: ReturnType<typeof makeStudent> | null;
    instructorActive?: boolean;
  } = {},
) {
  const holidays = options.holidays ?? [];
  const service = new TheoryAdminService(
    {
      repository: fakeRepo(options.repo),
      students: fakeStudentRepository(
        options.student === undefined
          ? makeStudent({ theoryExamApproved: false })
          : options.student,
      ),
      instructors: fakeInstructorRepository(
        makeInstructor({ active: options.instructorActive ?? true }),
      ),
      categories: { findById: async () => categoryB } as never,
      holidays: {
        getHolidays: async () => {
          if (holidays instanceof Error) throw holidays;
          return holidays;
        },
      },
    },
    () => NOW,
  );
  return service;
}

const classInput = {
  instructorId: 'i1',
  subject: 'Direção defensiva',
  startAt: '2026-12-02T13:00:00Z',
  endAt: '2026-12-02T15:00:00Z',
};

describe('TheoryAdminService - turmas (RN-09)', () => {
  it('usa capacidade padrão de 15 e rejeita acima do limite', async () => {
    const created = await build().createClass(classInput);
    expect(created.capacity).toBe(15);
    await expect(build().createClass({ ...classInput, capacity: 16 })).rejects.toThrow('15 alunos');
  });

  it('recusa turma no passado, instrutor inativo e período inválido', async () => {
    await expect(
      build().createClass({
        ...classInput,
        startAt: '2026-11-01T13:00:00Z',
        endAt: '2026-11-01T15:00:00Z',
      }),
    ).rejects.toThrow(ValidationError);
    await expect(build({ instructorActive: false }).createClass(classInput)).rejects.toThrow(
      'Instrutor inativo',
    );
    await expect(
      build().createClass({ ...classInput, endAt: '2026-12-02T13:10:00Z' }),
    ).rejects.toThrow('entre 30 minutos');
  });

  it('API 4: feriado nacional bloqueia até o admin confirmar', async () => {
    const holidays = [{ date: '2026-12-02', name: 'Feriado de teste' }];
    await expect(build({ holidays }).createClass(classInput)).rejects.toThrow('feriado nacional');
    const confirmed = await build({ holidays }).createClass({
      ...classInput,
      confirmHoliday: true,
    });
    expect(confirmed.warning).toContain('Feriado de teste');
  });

  it('API 4: calendário fora do ar não impede a criação (aviso)', async () => {
    const created = await build({ holidays: new ExternalApiError('x') }).createClass(classInput);
    expect(created.warning).toContain('indisponível');
  });

  it('localDateKey usa o fuso de São Paulo', () => {
    expect(localDateKey(new Date('2026-12-03T01:00:00Z'))).toBe('2026-12-02');
  });

  it('não reduz a capacidade abaixo das matrículas ativas', async () => {
    await expect(build().updateClass({ id: 'c1', capacity: 2 })).rejects.toThrow(
      'matrículas ativas',
    );
  });

  it('cancelar é exclusão lógica e idempotente; turma inexistente vira NOT_FOUND', async () => {
    const updateClass = vi.fn(async () => ({ ...baseClass, status: 'cancelled' as const }));
    const service = build({ repo: { updateClass } });
    expect((await service.cancelClass('c1')).status).toBe('cancelled');
    const already = build({
      repo: { findClassById: async () => ({ ...baseClass, status: 'cancelled' }), updateClass },
    });
    await already.cancelClass('c1');
    expect(updateClass).toHaveBeenCalledTimes(1);
    await expect(
      build({ repo: { findClassById: async () => null } }).cancelClass('zzz'),
    ).rejects.toThrow(NotFoundError);
  });
});

describe('TheoryAdminService - matrículas', () => {
  it('RN-09: recusa a matrícula quando a turma está lotada', async () => {
    const full = build({
      repo: { findClassById: async () => ({ ...baseClass, enrolledCount: 15 }) },
    });
    await expect(full.enroll({ theoryClassId: 'c1', studentId: 's1' })).rejects.toThrow('lotada');
  });

  it('matricula quando há vaga e respeita capacidade menor da turma', async () => {
    const enroll = vi.fn((classId: string, studentId: string, _max: number) =>
      baseEnroll(classId, studentId),
    );
    const ok = await build({ repo: { enroll } }).enroll({ theoryClassId: 'c1', studentId: 's1' });
    expect(ok.studentId).toBe('s1');
    expect(enroll.mock.calls[0]?.[2]).toBe(15);
    const small = build({
      repo: { findClassById: async () => ({ ...baseClass, capacity: 3, enrolledCount: 3 }) },
    });
    await expect(small.enroll({ theoryClassId: 'c1', studentId: 's1' })).rejects.toThrow(
      BusinessRuleError,
    );
  });

  it('só matricula em turma agendada que ainda não começou, e aluno existente', async () => {
    await expect(
      build({
        repo: { findClassById: async () => ({ ...baseClass, status: 'cancelled' }) },
      }).enroll({ theoryClassId: 'c1', studentId: 's1' }),
    ).rejects.toThrow('turmas agendadas');
    await expect(
      build({
        repo: {
          findClassById: async () => ({ ...baseClass, startAt: new Date('2026-11-27T10:00:00Z') }),
        },
      }).enroll({ theoryClassId: 'c1', studentId: 's1' }),
    ).rejects.toThrow('já começou');
    await expect(
      build({ student: null }).enroll({ theoryClassId: 'c1', studentId: 's1' }),
    ).rejects.toThrow('Aluno não encontrado');
  });

  it('cancelar matrícula inexistente e presença "cancelled" são rejeitados', async () => {
    await expect(
      build({ repo: { unenroll: async () => false } }).unenroll({
        theoryClassId: 'c1',
        studentId: 's1',
      }),
    ).rejects.toThrow(NotFoundError);
    await expect(
      build().setAttendance({
        theoryClassId: 'c1',
        studentId: 's1',
        attendanceStatus: 'cancelled',
      }),
    ).rejects.toThrow('cancelar matrícula');
    await expect(
      build().setAttendance({ theoryClassId: 'c1', studentId: 's1', attendanceStatus: 'talvez' }),
    ).rejects.toThrow(ValidationError);
  });
});

async function baseEnroll(classId: string, studentId: string) {
  return {
    id: 'e1',
    theoryClassId: classId,
    studentId,
    studentName: 'Aluno',
    attendanceStatus: 'enrolled' as never,
    enrolledAt: NOW,
  };
}

describe('TheoryAdminService - exames (RN-01)', () => {
  const exam = { studentId: 's1', score: 22, takenAt: '2026-11-20T10:00:00Z' };

  it('calcula aprovação e tentativa no main, ignorando o que o renderer enviar', async () => {
    const createExam = vi.fn(
      async (i) =>
        ({ ...i, id: 'x', studentName: 'A', approvedAt: i.takenAt }) as TheoryExamAdminRecord,
    );
    const service = build({ repo: { createExam, countExamAttempts: async () => 2 } });
    const result = await service.createExam({ ...exam, approved: false, attempt: 99 });
    expect(result.approved).toBe(true);
    expect(createExam.mock.calls[0]?.[0]).toMatchObject({
      approved: true,
      attempt: 3,
      questions: 30,
      minCorrect: 20,
    });
  });

  it('19 de 30 reprova', async () => {
    expect((await build().createExam({ ...exam, score: 19 })).approved).toBe(false);
  });

  it('piso federal: não aceita mínimo abaixo de 20, acertos acima do total ou data futura', async () => {
    await expect(build().createExam({ ...exam, minCorrect: 15 })).rejects.toThrow(
      'mínimo de acertos',
    );
    await expect(build().createExam({ ...exam, score: 31 })).rejects.toThrow('exceder');
    await expect(build().createExam({ ...exam, questions: 20 })).rejects.toThrow('no mínimo 30');
    await expect(build().createExam({ ...exam, takenAt: '2026-12-25T10:00:00Z' })).rejects.toThrow(
      'futuro',
    );
  });

  it('não registra novo exame para quem já foi aprovado', async () => {
    await expect(
      build({ student: makeStudent({ theoryExamApproved: true }) }).createExam(exam),
    ).rejects.toThrow('já possui aprovação');
  });

  it('exame que fundamenta licença não pode ser excluído', async () => {
    await expect(
      build({ repo: { examHasLicense: async () => true } }).deleteExam('x1'),
    ).rejects.toThrow(ConflictError);
    await expect(build().deleteExam('x1')).resolves.toBeUndefined();
  });
});

describe('TheoryAdminService - Licença de Aprendizagem (US-36)', () => {
  const license = { studentId: 's1', categoryId: '2', issuedAt: '2026-11-25T10:00:00Z' };

  it('primeira habilitação sem aprovação no exame é recusada com a mensagem da US-36', async () => {
    await expect(
      build({ student: makeStudent({ theoryExamApproved: false }) }).createLicense(license),
    ).rejects.toThrow('Licença exige aprovação no exame teórico');
  });

  it('com exame aprovado emite a licença vinculada ao exame', async () => {
    const createLicense = vi.fn(
      async (i) =>
        ({ ...i, id: 'l', studentName: 'A', categoryCode: 'B' }) as LearningLicenseAdminRecord,
    );
    const service = build({
      student: makeStudent({ theoryExamApproved: true }),
      repo: { createLicense },
    });
    const result = await service.createLicense(license);
    expect(result.status).toBe('issued');
    expect(createLicense.mock.calls[0]?.[0]).toMatchObject({ theoryExamId: 'x9' });
  });

  it('mudança de categoria não exige exame de primeira habilitação', async () => {
    const service = build({
      student: makeStudent({
        habilitationProcessType: HabilitationProcessType.ChangeC,
        theoryExamApproved: false,
      }),
    });
    await expect(service.createLicense(license)).resolves.toMatchObject({ status: 'issued' });
  });

  it('recusa licença duplicada vigente, expedição futura e validade anterior à expedição', async () => {
    const approved = makeStudent({ theoryExamApproved: true });
    await expect(
      build({ student: approved, repo: { hasActiveLicense: async () => true } }).createLicense(
        license,
      ),
    ).rejects.toThrow(ConflictError);
    await expect(
      build({ student: approved }).createLicense({ ...license, issuedAt: '2026-12-30T00:00:00Z' }),
    ).rejects.toThrow('futuro');
    await expect(
      build({ student: approved }).createLicense({ ...license, expiresAt: '2026-01-01T00:00:00Z' }),
    ).rejects.toThrow('validade');
  });

  it('cancelar licença é exclusão lógica e idempotente', async () => {
    const current: LearningLicenseAdminRecord = {
      id: 'l1',
      studentId: 's1',
      studentName: 'A',
      categoryId: '2',
      categoryCode: 'B',
      theoryExamId: null,
      licenseNumber: null,
      status: 'issued' as never,
      issuedAt: NOW,
      expiresAt: null,
      notes: null,
    };
    const updateLicense = vi.fn(async (_input: { id: string; status?: string }) => ({
      ...current,
      status: 'cancelled' as never,
    }));
    const service = build({ repo: { findLicenseById: async () => current, updateLicense } });
    expect((await service.cancelLicense('l1')).status).toBe('cancelled');
    expect(updateLicense.mock.calls[0]?.[0]).toEqual({ id: 'l1', status: 'cancelled' });
  });
});

describe('LookupService (APIs 2 e 3)', () => {
  const service = new LookupService({
    cep: {
      lookup: async (raw) =>
        raw.replace(/\D/g, '') === '01001000'
          ? {
              cep: '01001000',
              street: 'Praça da Sé',
              complement: '',
              neighborhood: 'Sé',
              city: 'São Paulo',
              state: 'SP',
            }
          : null,
    },
    fipe: {
      quote: async (code) =>
        code === '001267-0'
          ? {
              fipeCode: code,
              brand: 'Fiat',
              model: 'Argo',
              modelYear: 2022,
              fuel: 'Gasolina',
              referenceMonth: 'nov',
              value: '62000.00',
            }
          : null,
    },
  });

  it('CEP: valida entrada, encontra e informa inexistente', async () => {
    expect((await service.lookupCep({ cep: '01001-000' })).city).toBe('São Paulo');
    await expect(service.lookupCep({ cep: '123' })).rejects.toThrow(ValidationError);
    await expect(service.lookupCep({ cep: '99999-999' })).rejects.toThrow('CEP não encontrado');
    await expect(service.lookupCep(null)).rejects.toThrow(ValidationError);
  });

  it('FIPE: valida formato e ano, encontra e informa inexistente', async () => {
    expect((await service.lookupFipe({ fipeCode: '001267-0' })).value).toBe('62000.00');
    await expect(service.lookupFipe({ fipeCode: 'abc' })).rejects.toThrow(ValidationError);
    await expect(service.lookupFipe({ fipeCode: '001267-0', modelYear: 'x' })).rejects.toThrow(
      'Ano do modelo',
    );
    await expect(service.lookupFipe({ fipeCode: '000000-0' })).rejects.toThrow('não encontrado');
  });
});
