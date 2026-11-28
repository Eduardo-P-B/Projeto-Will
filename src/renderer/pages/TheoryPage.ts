import type {
  CategoryDto,
  InstructorDto,
  LearningLicenseDto,
  StudentDto,
  TheoryAttendanceDto,
  TheoryClassDto,
  TheoryEnrollmentDto,
  TheoryExamDto,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';
import { clearElement, createElement, showAlert } from '../components/dom';
import {
  categoryOptionLabel,
  collectPaged,
  confirmDialog,
  createEmptyState,
  createErrorState,
  createLoadingState,
  formatDateTimeBr,
  fromDatetimeLocalValue,
  getBusinessCode,
  toDatetimeLocalValue,
} from '../components/ui';
import { CategoriesService } from '../services/categoriesService';
import { InstructorsService } from '../services/instructorsService';
import { StudentsService } from '../services/studentsService';
import { TheoryService } from '../services/theoryService';

type TabId = 'classes' | 'exams' | 'licenses';
type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const CLASS_STATUS: Record<string, [string, string]> = {
  scheduled: ['Agendada', 'text-bg-primary'],
  in_progress: ['Em andamento', 'text-bg-warning'],
  completed: ['Concluída', 'text-bg-success'],
  cancelled: ['Cancelada', 'text-bg-secondary'],
};
const LICENSE_STATUS: Record<string, [string, string]> = {
  issued: ['Vigente', 'text-bg-success'],
  suspended: ['Suspensa', 'text-bg-warning'],
  expired: ['Expirada', 'text-bg-secondary'],
  cancelled: ['Cancelada', 'text-bg-danger'],
};
const ATTENDANCE: ReadonlyArray<readonly [TheoryAttendanceDto, string]> = [
  ['enrolled', 'Matriculado'],
  ['present', 'Presente'],
  ['absent', 'Ausente'],
];

interface Lookups {
  students: StudentDto[];
  instructors: InstructorDto[];
  categories: CategoryDto[];
}

/** Módulo teórico (admin): turmas com matrículas (RN-09), exames teóricos e Licença de Aprendizagem. */
export class TheoryPage {
  private readonly service = new TheoryService();
  private tab: TabId = 'classes';
  private lookups: Lookups | null = null;
  private feedbackEl!: HTMLElement;
  private bodyEl!: HTMLElement;
  private destroyed = false;

  constructor(private readonly container: HTMLElement) {}

  render(): void {
    clearElement(this.container);
    this.container.append(
      createElement('h1', 'h3 mb-1', 'Teoria e licenças'),
      createElement(
        'p',
        'text-secondary',
        'Turmas teóricas (máximo de 15 alunos), exames teóricos e Licença de Aprendizagem — pré-requisitos para as aulas práticas.',
      ),
    );
    const nav = createElement('ul', 'nav nav-tabs mb-3');
    nav.setAttribute('role', 'tablist');
    for (const [id, label] of [
      ['classes', 'Turmas'],
      ['exams', 'Exames teóricos'],
      ['licenses', 'Licenças'],
    ] as const) {
      const li = createElement('li', 'nav-item');
      const btn = createElement('button', `nav-link${this.tab === id ? ' active' : ''}`, label);
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(this.tab === id));
      btn.addEventListener('click', () => {
        this.tab = id;
        this.render();
      });
      li.append(btn);
      nav.append(li);
    }
    this.feedbackEl = createElement('div', 'mb-3');
    this.feedbackEl.setAttribute('aria-live', 'polite');
    this.bodyEl = createElement('div');
    this.container.append(nav, this.feedbackEl, this.bodyEl);
    void this.renderTab();
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  private async renderTab(): Promise<void> {
    if (this.tab === 'classes') await this.renderClasses();
    else if (this.tab === 'exams') await this.renderExams();
    else await this.renderLicenses();
  }

  // ------------------------------------------------------------------ comum

  private async ensureLookups(): Promise<Lookups | null> {
    if (this.lookups) return this.lookups;
    const [students, instructors, categories] = await Promise.all([
      collectPaged<StudentDto>((page, pageSize) => new StudentsService().list({ page, pageSize })),
      collectPaged<InstructorDto>((page, pageSize) =>
        new InstructorsService().list({ page, pageSize }),
      ),
      new CategoriesService().list(),
    ]);
    if (!students.ok || !instructors.ok || !categories.ok) {
      this.notify('Não foi possível carregar os cadastros de apoio.', 'danger');
      return null;
    }
    this.lookups = {
      students: students.data.filter((s) => s.status === 'active'),
      instructors: instructors.data.filter((i) => i.isActive),
      categories: categories.data.filter((c) => c.isActive),
    };
    return this.lookups;
  }

  /** Converte `datetime-local` em ISO; vazio/ inválido vira '' e o main responde com erro de validação. */
  private dt(value: string): string {
    return fromDatetimeLocalValue(value) ?? '';
  }

  private notify(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (!this.destroyed) showAlert(this.feedbackEl, message, variant);
  }

  private field(
    body: HTMLElement,
    controls: Record<string, Control>,
    id: string,
    label: string,
    build: () => Control,
    col = 'col-12 col-md-6',
  ): void {
    const wrap = createElement('div', col);
    const lab = createElement('label', 'form-label', label);
    lab.htmlFor = `theory-${id}`;
    const el = build();
    el.id = `theory-${id}`;
    controls[id] = el;
    wrap.append(lab, el);
    body.append(wrap);
  }

  private select(entries: ReadonlyArray<readonly [string, string]>, value = ''): HTMLSelectElement {
    const el = createElement('select', 'form-select');
    for (const [v, t] of [['', 'Selecione...'] as const, ...entries]) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = t;
      el.append(o);
    }
    el.value = value;
    return el;
  }

  private input(
    type: string,
    value = '',
    extra?: (el: HTMLInputElement) => void,
  ): HTMLInputElement {
    const el = createElement('input', 'form-control');
    el.type = type;
    el.value = value;
    extra?.(el);
    return el;
  }

  private textarea(value = '', max = 1000): HTMLTextAreaElement {
    const el = createElement('textarea', 'form-control');
    el.rows = 2;
    el.maxLength = max;
    el.value = value;
    return el;
  }

  /** Monta um card de formulário; `build` adiciona os campos e `onSubmit` recebe os controles. */
  private openForm(
    host: HTMLElement,
    title: string,
    submitLabel: string,
    build: (body: HTMLElement, controls: Record<string, Control>) => void,
    onSubmit: (controls: Record<string, Control>, feedback: HTMLElement) => Promise<boolean>,
  ): void {
    clearElement(host);
    const card = createElement('section', 'card border-0 shadow-sm mb-4');
    const form = createElement('form', 'card-body row g-3');
    form.noValidate = true;
    form.setAttribute('aria-label', title);
    form.append(createElement('h2', 'h5 col-12 mb-0', title));
    const controls: Record<string, Control> = {};
    build(form, controls);
    const feedback = createElement('div', 'col-12');
    feedback.setAttribute('aria-live', 'polite');
    const actions = createElement('div', 'col-12 d-flex gap-2');
    const submit = createElement('button', 'btn btn-primary', submitLabel);
    submit.type = 'submit';
    const close = createElement('button', 'btn btn-outline-secondary', 'Fechar');
    close.type = 'button';
    close.addEventListener('click', () => clearElement(host));
    actions.append(submit, close);
    form.append(feedback, actions);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      for (const c of Object.values(controls)) c.classList.remove('is-invalid');
      submit.disabled = true;
      onSubmit(controls, feedback)
        .then((done) => {
          if (done && !this.destroyed) clearElement(host);
        })
        .catch(() =>
          showAlert(feedback, 'Não foi possível concluir a operação. Tente novamente.', 'danger'),
        )
        .finally(() => {
          submit.disabled = false;
        });
    });
    card.append(form);
    host.append(card);
    (Object.values(controls)[0] as HTMLElement | undefined)?.focus();
  }

  private requireFields(
    controls: Record<string, Control>,
    feedback: HTMLElement,
    rules: ReadonlyArray<readonly [string, string]>,
  ): boolean {
    for (const [id, message] of rules) {
      if (!controls[id]?.value.trim()) {
        controls[id]?.classList.add('is-invalid');
        controls[id]?.focus();
        showAlert(feedback, message, 'danger');
        return false;
      }
    }
    return true;
  }

  private fail(
    result: ApiResult<unknown>,
    controls: Record<string, Control>,
    feedback: HTMLElement,
  ): void {
    if (result.ok) return;
    const field = (result.error.details as { field?: unknown } | undefined)?.field;
    if (typeof field === 'string' && controls[field]) controls[field].classList.add('is-invalid');
    showAlert(feedback, result.error.message, 'danger');
  }

  private table(
    host: HTMLElement,
    headers: string[],
    rows: HTMLTableRowElement[],
    emptyText: string,
  ): void {
    if (rows.length === 0) {
      host.append(createEmptyState(emptyText));
      return;
    }
    const wrap = createElement('div', 'table-responsive card border-0 shadow-sm');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const head = createElement('tr');
    for (const h of headers) {
      const th = createElement('th', '', h);
      th.scope = 'col';
      head.append(th);
    }
    const thead = createElement('thead', 'table-light');
    thead.append(head);
    const tbody = createElement('tbody');
    tbody.append(...rows);
    table.append(thead, tbody);
    wrap.append(table);
    host.append(wrap);
  }

  private row(cells: Array<string | HTMLElement>): HTMLTableRowElement {
    const tr = createElement('tr');
    for (const c of cells) {
      const td = createElement('td');
      if (typeof c === 'string') td.textContent = c;
      else td.append(c);
      tr.append(td);
    }
    return tr;
  }

  private badge(map: Record<string, [string, string]>, key: string): HTMLElement {
    const [label, cls] = map[key] ?? [key, 'text-bg-light'];
    return createElement('span', `badge ${cls}`, label);
  }

  private actionButtons(items: ReadonlyArray<readonly [string, string, () => void]>): HTMLElement {
    const wrap = createElement('div', 'text-nowrap');
    for (const [label, variant, handler] of items) {
      const b = createElement('button', `btn btn-sm btn-outline-${variant} me-1`, label);
      b.type = 'button';
      b.addEventListener('click', handler);
      wrap.append(b);
    }
    return wrap;
  }

  private toolbar(title: string, addLabel: string, onAdd: () => void): HTMLElement {
    const bar = createElement('div', 'd-flex justify-content-between align-items-center mb-3');
    bar.append(createElement('h2', 'h5 mb-0', title));
    const btn = createElement('button', 'btn btn-primary', addLabel);
    btn.type = 'button';
    btn.addEventListener('click', onAdd);
    bar.append(btn);
    return bar;
  }

  // ------------------------------------------------------------------ turmas + matrículas

  private async renderClasses(): Promise<void> {
    const formHost = createElement('div');
    const panelHost = createElement('div');
    const listHost = createElement('div');
    this.bodyEl.append(
      this.toolbar(
        'Turmas teóricas',
        'Nova turma',
        () => void this.classForm(formHost, null, () => void loadList()),
      ),
      formHost,
      panelHost,
      listHost,
    );
    const loadList = async (): Promise<void> => {
      clearElement(listHost);
      listHost.append(createLoadingState('Carregando turmas...'));
      const all = await collectPaged<TheoryClassDto>((page, pageSize) =>
        this.service.listClasses({ page, pageSize }),
      );
      if (this.destroyed) return;
      clearElement(listHost);
      if (!all.ok) {
        listHost.append(createErrorState(all.error.message, () => void loadList()));
        return;
      }
      const rows = all.data.map((c) =>
        this.row([
          c.subject,
          formatDateTimeBr(c.startAt),
          c.instructorName,
          c.location ?? '—',
          `${c.enrolledCount}/${c.capacity}`,
          this.badge(CLASS_STATUS, c.status),
          this.actionButtons([
            [
              'Matrículas',
              'primary',
              () => void this.enrollmentsPanel(panelHost, c, () => void loadList()),
            ],
            ...(c.status === 'scheduled' || c.status === 'in_progress'
              ? ([
                  [
                    'Editar',
                    'secondary',
                    () => void this.classForm(formHost, c, () => void loadList()),
                  ],
                  ['Cancelar', 'danger', () => void this.cancelClass(c, () => void loadList())],
                ] as const)
              : []),
          ]),
        ]),
      );
      this.table(
        listHost,
        ['Assunto', 'Início', 'Instrutor', 'Local', 'Vagas', 'Status', 'Ações'],
        rows,
        'Nenhuma turma cadastrada.',
      );
    };
    await loadList();
  }

  private async classForm(
    host: HTMLElement,
    current: TheoryClassDto | null,
    reload: () => void,
  ): Promise<void> {
    const lookups = await this.ensureLookups();
    if (!lookups) return;
    this.openForm(
      host,
      current ? 'Editar turma teórica' : 'Nova turma teórica',
      current ? 'Salvar' : 'Criar turma',
      (body, c) => {
        this.field(body, c, 'subject', 'Assunto', () =>
          this.input('text', current?.subject ?? '', (e) => {
            e.maxLength = 120;
          }),
        );
        this.field(body, c, 'instructorId', 'Instrutor', () =>
          this.select(
            lookups.instructors.map((i) => [i.id, i.fullName] as const),
            current?.instructorId ?? '',
          ),
        );
        this.field(body, c, 'startAt', 'Início', () =>
          this.input('datetime-local', current ? toDatetimeLocalValue(current.startAt) : ''),
        );
        this.field(body, c, 'endAt', 'Fim', () =>
          this.input('datetime-local', current ? toDatetimeLocalValue(current.endAt) : ''),
        );
        this.field(
          body,
          c,
          'capacity',
          'Vagas (máximo 15)',
          () =>
            this.input('number', String(current?.capacity ?? 15), (e) => {
              e.min = '1';
              e.max = '15';
            }),
          'col-6 col-md-3',
        );
        this.field(
          body,
          c,
          'location',
          'Local',
          () =>
            this.input('text', current?.location ?? '', (e) => {
              e.maxLength = 120;
            }),
          'col-6 col-md-9',
        );
      },
      async (c, feedback) => {
        if (
          !this.requireFields(c, feedback, [
            ['subject', 'Informe o assunto.'],
            ['instructorId', 'Selecione o instrutor.'],
            ['startAt', 'Informe o início.'],
            ['endAt', 'Informe o fim.'],
          ])
        )
          return false;
        const capacity = Number(c.capacity?.value);
        if (!Number.isInteger(capacity) || capacity < 1 || capacity > 15) {
          c.capacity?.classList.add('is-invalid');
          showAlert(feedback, 'A capacidade deve ser de 1 a 15 alunos (RN-09).', 'danger');
          return false;
        }
        const payload = {
          instructorId: c.instructorId!.value,
          subject: c.subject!.value.trim(),
          startAt: this.dt(c.startAt!.value),
          endAt: this.dt(c.endAt!.value),
          capacity,
          location: c.location!.value.trim() || null,
        };
        const send = (confirmHoliday: boolean): Promise<ApiResult<TheoryClassDto>> =>
          current
            ? this.service.updateClass({
                id: current.id,
                ...payload,
                ...(confirmHoliday ? { confirmHoliday } : {}),
              })
            : this.service.createClass({
                ...payload,
                ...(confirmHoliday ? { confirmHoliday } : {}),
              });
        let result = await send(false);
        if (!result.ok && getBusinessCode(result.error.details) === 'THEORY_CLASS_ON_HOLIDAY') {
          const ok = await confirmDialog({
            title: 'Data em feriado',
            message: result.error.message,
            confirmLabel: 'Criar mesmo assim',
            confirmVariant: 'primary',
          });
          if (ok) result = await send(true);
        }
        if (!result.ok) {
          this.fail(result, c, feedback);
          return false;
        }
        this.notify(
          result.data.warning ? `Turma salva. ${result.data.warning}` : 'Turma salva.',
          result.data.warning ? 'warning' : 'success',
        );
        reload();
        return true;
      },
    );
  }

  private async cancelClass(c: TheoryClassDto, reload: () => void): Promise<void> {
    const ok = await confirmDialog({
      title: 'Cancelar turma',
      message: `Cancelar a turma "${c.subject}"? As matrículas permanecem registradas.`,
      confirmLabel: 'Cancelar turma',
    });
    if (!ok) return;
    const result = await this.service.cancelClass(c.id);
    if (!result.ok) {
      this.notify(result.error.message, 'danger');
      return;
    }
    this.notify('Turma cancelada.', 'success');
    reload();
  }

  private async enrollmentsPanel(
    host: HTMLElement,
    c: TheoryClassDto,
    reloadClasses: () => void,
  ): Promise<void> {
    const lookups = await this.ensureLookups();
    if (!lookups) return;
    const render = async (): Promise<void> => {
      clearElement(host);
      const card = createElement('section', 'card border-0 shadow-sm mb-4');
      const body = createElement('div', 'card-body');
      const head = createElement('div', 'd-flex justify-content-between align-items-start mb-2');
      head.append(createElement('h2', 'h5 mb-0', `Matrículas — ${c.subject}`));
      const close = createElement('button', 'btn btn-sm btn-outline-secondary', 'Fechar');
      close.type = 'button';
      close.addEventListener('click', () => clearElement(host));
      head.append(close);
      const feedback = createElement('div', 'mb-2');
      feedback.setAttribute('aria-live', 'polite');
      const listHost = createElement('div');
      body.append(head, feedback, listHost);
      card.append(body);
      host.append(card);

      const result = await this.service.listEnrollments(c.id);
      if (this.destroyed) return;
      if (!result.ok) {
        showAlert(feedback, result.error.message, 'danger');
        return;
      }
      const enrollments = result.data;
      const full = enrollments.length >= c.capacity;
      body.insertBefore(
        createElement(
          'p',
          'text-secondary small',
          `${enrollments.length} de ${c.capacity} vagas ocupadas${full ? ' — turma lotada.' : '.'}`,
        ),
        feedback,
      );

      // Matricular
      const enrolled = new Set(enrollments.map((e) => e.studentId));
      const add = createElement('div', 'd-flex gap-2 mb-3');
      const sel = this.select(
        lookups.students.filter((s) => !enrolled.has(s.id)).map((s) => [s.id, s.fullName] as const),
      );
      sel.setAttribute('aria-label', 'Aluno a matricular');
      sel.className = 'form-select';
      sel.disabled = full || c.status !== 'scheduled';
      const btn = createElement('button', 'btn btn-primary', 'Matricular');
      btn.type = 'button';
      btn.disabled = sel.disabled;
      btn.addEventListener('click', () => {
        if (!sel.value) {
          showAlert(feedback, 'Selecione o aluno.', 'warning');
          return;
        }
        void this.service.enroll({ theoryClassId: c.id, studentId: sel.value }).then((r) => {
          if (!r.ok) {
            showAlert(feedback, r.error.message, 'danger');
            return;
          }
          this.notify('Aluno matriculado.', 'success');
          c = { ...c, enrolledCount: c.enrolledCount + 1 };
          reloadClasses();
          void render();
        });
      });
      add.append(sel, btn);
      listHost.append(add);

      this.table(
        listHost,
        ['Aluno', 'Matrícula', 'Presença', ''],
        enrollments.map((e) =>
          this.enrollmentRow(e, c, feedback, () => {
            reloadClasses();
            void render();
          }),
        ),
        'Nenhum aluno matriculado.',
      );
    };
    await render();
  }

  private enrollmentRow(
    e: TheoryEnrollmentDto,
    c: TheoryClassDto,
    feedback: HTMLElement,
    refresh: () => void,
  ): HTMLTableRowElement {
    const sel = this.select(
      ATTENDANCE.map(([v, t]) => [v, t] as const),
      e.attendanceStatus,
    );
    sel.setAttribute('aria-label', `Presença de ${e.studentName}`);
    sel.addEventListener('change', () => {
      void this.service
        .setAttendance({
          theoryClassId: c.id,
          studentId: e.studentId,
          attendanceStatus: sel.value as TheoryAttendanceDto,
        })
        .then((r) => {
          if (!r.ok) {
            showAlert(feedback, r.error.message, 'danger');
            sel.value = e.attendanceStatus;
          }
        });
    });
    const remove = createElement('button', 'btn btn-sm btn-outline-danger', 'Cancelar matrícula');
    remove.type = 'button';
    remove.addEventListener('click', () => {
      void confirmDialog({
        title: 'Cancelar matrícula',
        message: `Cancelar a matrícula de ${e.studentName}? A vaga será liberada.`,
        confirmLabel: 'Cancelar matrícula',
      }).then((ok) => {
        if (!ok) return;
        void this.service.unenroll({ theoryClassId: c.id, studentId: e.studentId }).then((r) => {
          if (!r.ok) {
            showAlert(feedback, r.error.message, 'danger');
            return;
          }
          this.notify('Matrícula cancelada.', 'success');
          refresh();
        });
      });
    });
    return this.row([e.studentName, formatDateTimeBr(e.enrolledAt), sel, remove]);
  }

  // ------------------------------------------------------------------ exames

  private async renderExams(): Promise<void> {
    const formHost = createElement('div');
    const listHost = createElement('div');
    this.bodyEl.append(
      this.toolbar(
        'Exames teóricos',
        'Registrar exame',
        () => void this.examForm(formHost, null, () => void loadList()),
      ),
      formHost,
      listHost,
    );
    const loadList = async (): Promise<void> => {
      clearElement(listHost);
      listHost.append(createLoadingState('Carregando exames...'));
      const all = await collectPaged<TheoryExamDto>((page, pageSize) =>
        this.service.listExams({ page, pageSize }),
      );
      if (this.destroyed) return;
      clearElement(listHost);
      if (!all.ok) {
        listHost.append(createErrorState(all.error.message, () => void loadList()));
        return;
      }
      const rows = all.data.map((e) =>
        this.row([
          e.studentName,
          formatDateTimeBr(e.takenAt),
          `${e.score}/${e.questions} (mín. ${e.minCorrect})`,
          `${e.attempt}ª`,
          createElement(
            'span',
            `badge ${e.approved ? 'text-bg-success' : 'text-bg-danger'}`,
            e.approved ? 'Aprovado' : 'Reprovado',
          ),
          e.evidenceReference ?? '—',
          this.actionButtons([
            ['Editar', 'secondary', () => void this.examForm(formHost, e, () => void loadList())],
            ['Excluir', 'danger', () => void this.deleteExam(e, () => void loadList())],
          ]),
        ]),
      );
      this.table(
        listHost,
        ['Aluno', 'Data', 'Acertos', 'Tentativa', 'Resultado', 'Protocolo', 'Ações'],
        rows,
        'Nenhum exame registrado.',
      );
    };
    await loadList();
  }

  private async examForm(
    host: HTMLElement,
    current: TheoryExamDto | null,
    reload: () => void,
  ): Promise<void> {
    const lookups = await this.ensureLookups();
    if (!lookups) return;
    this.openForm(
      host,
      current ? `Editar exame de ${current.studentName}` : 'Registrar exame teórico',
      current ? 'Salvar' : 'Registrar',
      (body, c) => {
        if (!current) {
          this.field(body, c, 'studentId', 'Aluno', () =>
            this.select(lookups.students.map((s) => [s.id, s.fullName] as const)),
          );
          this.field(body, c, 'takenAt', 'Data do exame', () => this.input('datetime-local'));
          this.field(
            body,
            c,
            'score',
            'Acertos (de 30)',
            () =>
              this.input('number', '', (e) => {
                e.min = '0';
                e.max = '30';
              }),
            'col-6 col-md-3',
          );
        }
        this.field(body, c, 'evidenceReference', 'Protocolo/evidência', () =>
          this.input('text', current?.evidenceReference ?? '', (e) => {
            e.maxLength = 255;
          }),
        );
        this.field(
          body,
          c,
          'notes',
          'Observações',
          () => this.textarea(current?.notes ?? ''),
          'col-12',
        );
      },
      async (c, feedback) => {
        if (current) {
          const r = await this.service.updateExam({
            id: current.id,
            evidenceReference: c.evidenceReference!.value.trim() || null,
            notes: c.notes!.value.trim() || null,
          });
          if (!r.ok) {
            this.fail(r, c, feedback);
            return false;
          }
          this.notify('Exame atualizado.', 'success');
          reload();
          return true;
        }
        if (
          !this.requireFields(c, feedback, [
            ['studentId', 'Selecione o aluno.'],
            ['takenAt', 'Informe a data do exame.'],
            ['score', 'Informe o número de acertos.'],
          ])
        )
          return false;
        const r = await this.service.createExam({
          studentId: c.studentId!.value,
          score: Number(c.score!.value),
          takenAt: this.dt(c.takenAt!.value),
          evidenceReference: c.evidenceReference!.value.trim() || null,
          notes: c.notes!.value.trim() || null,
        });
        if (!r.ok) {
          this.fail(r, c, feedback);
          return false;
        }
        this.notify(
          r.data.approved
            ? 'Exame registrado: aluno aprovado.'
            : 'Exame registrado: aluno reprovado.',
          r.data.approved ? 'success' : 'info',
        );
        reload();
        return true;
      },
    );
  }

  private async deleteExam(e: TheoryExamDto, reload: () => void): Promise<void> {
    const ok = await confirmDialog({
      title: 'Excluir exame',
      message: `Excluir o exame de ${e.studentName}? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
    });
    if (!ok) return;
    const r = await this.service.deleteExam(e.id);
    if (!r.ok) {
      this.notify(r.error.message, 'danger');
      return;
    }
    this.notify('Exame excluído.', 'success');
    reload();
  }

  // ------------------------------------------------------------------ licenças

  private async renderLicenses(): Promise<void> {
    const formHost = createElement('div');
    const listHost = createElement('div');
    this.bodyEl.append(
      this.toolbar(
        'Licenças de Aprendizagem',
        'Emitir licença',
        () => void this.licenseForm(formHost, () => void loadList()),
      ),
      formHost,
      listHost,
    );
    const loadList = async (): Promise<void> => {
      clearElement(listHost);
      listHost.append(createLoadingState('Carregando licenças...'));
      const all = await collectPaged<LearningLicenseDto>((page, pageSize) =>
        this.service.listLicenses({ page, pageSize }),
      );
      if (this.destroyed) return;
      clearElement(listHost);
      if (!all.ok) {
        listHost.append(createErrorState(all.error.message, () => void loadList()));
        return;
      }
      const change = (l: LearningLicenseDto, status: 'issued' | 'suspended'): void => {
        void this.service.updateLicense({ id: l.id, status }).then((r) => {
          if (!r.ok) {
            this.notify(r.error.message, 'danger');
            return;
          }
          this.notify(
            status === 'suspended' ? 'Licença suspensa.' : 'Licença reativada.',
            'success',
          );
          void loadList();
        });
      };
      const rows = all.data.map((l) =>
        this.row([
          l.studentName,
          l.categoryCode,
          l.licenseNumber ?? '—',
          formatDateTimeBr(l.issuedAt),
          l.expiresAt ? formatDateTimeBr(l.expiresAt) : '—',
          this.badge(LICENSE_STATUS, l.status),
          this.actionButtons([
            ...(l.status === 'issued'
              ? ([['Suspender', 'secondary', () => change(l, 'suspended')]] as const)
              : []),
            ...(l.status === 'suspended'
              ? ([['Reativar', 'secondary', () => change(l, 'issued')]] as const)
              : []),
            ...(l.status !== 'cancelled'
              ? ([
                  ['Cancelar', 'danger', () => void this.cancelLicense(l, () => void loadList())],
                ] as const)
              : []),
          ]),
        ]),
      );
      this.table(
        listHost,
        ['Aluno', 'Cat.', 'Número', 'Expedição', 'Validade', 'Status', 'Ações'],
        rows,
        'Nenhuma licença emitida.',
      );
    };
    await loadList();
  }

  private async licenseForm(host: HTMLElement, reload: () => void): Promise<void> {
    const lookups = await this.ensureLookups();
    if (!lookups) return;
    this.openForm(
      host,
      'Emitir Licença de Aprendizagem',
      'Emitir',
      (body, c) => {
        this.field(body, c, 'studentId', 'Aluno', () =>
          this.select(lookups.students.map((s) => [s.id, s.fullName] as const)),
        );
        this.field(body, c, 'categoryId', 'Categoria', () =>
          this.select(lookups.categories.map((cat) => [cat.id, categoryOptionLabel(cat)] as const)),
        );
        this.field(body, c, 'issuedAt', 'Expedição', () => this.input('datetime-local'));
        this.field(body, c, 'expiresAt', 'Validade (opcional)', () => this.input('datetime-local'));
        this.field(body, c, 'licenseNumber', 'Número da licença (opcional)', () =>
          this.input('text', '', (e) => {
            e.maxLength = 40;
          }),
        );
        this.field(body, c, 'notes', 'Observações', () => this.textarea(), 'col-12');
      },
      async (c, feedback) => {
        if (
          !this.requireFields(c, feedback, [
            ['studentId', 'Selecione o aluno.'],
            ['categoryId', 'Selecione a categoria.'],
            ['issuedAt', 'Informe a data de expedição.'],
          ])
        )
          return false;
        const r = await this.service.createLicense({
          studentId: c.studentId!.value,
          categoryId: c.categoryId!.value,
          issuedAt: this.dt(c.issuedAt!.value),
          ...(c.expiresAt!.value ? { expiresAt: this.dt(c.expiresAt!.value) } : {}),
          ...(c.licenseNumber!.value.trim()
            ? { licenseNumber: c.licenseNumber!.value.trim() }
            : {}),
          ...(c.notes!.value.trim() ? { notes: c.notes!.value.trim() } : {}),
        });
        if (!r.ok) {
          this.fail(r, c, feedback);
          return false;
        }
        this.notify('Licença de Aprendizagem emitida.', 'success');
        reload();
        return true;
      },
    );
  }

  private async cancelLicense(l: LearningLicenseDto, reload: () => void): Promise<void> {
    const ok = await confirmDialog({
      title: 'Cancelar licença',
      message: `Cancelar a licença de ${l.studentName}? O aluno deixará de poder agendar aulas práticas.`,
      confirmLabel: 'Cancelar licença',
    });
    if (!ok) return;
    const r = await this.service.cancelLicense(l.id);
    if (!r.ok) {
      this.notify(r.error.message, 'danger');
      return;
    }
    this.notify('Licença cancelada.', 'success');
    reload();
  }
}
