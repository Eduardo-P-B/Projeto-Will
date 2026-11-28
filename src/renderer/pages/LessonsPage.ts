import type {
  CategoryDto,
  InstructorDto,
  PracticalLessonDto,
  RoleCode,
  StudentDto,
  VehicleDto,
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
  getFieldFromErrorDetails,
  lessonStatusBadgeClass,
  lessonStatusLabel,
  toDatetimeLocalValue,
} from '../components/ui';
import { CategoriesService } from '../services/categoriesService';
import { InstructorsService } from '../services/instructorsService';
import { LessonsService } from '../services/lessonsService';
import { StudentsService } from '../services/studentsService';
import { VehiclesService } from '../services/vehiclesService';

const STATUS_FILTERS: ReadonlyArray<readonly [string, string]> = [
  ['', 'Todos os status'],
  ['scheduled', 'Agendada'],
  ['in_progress', 'Em andamento'],
  ['completed', 'Realizada'],
  ['cancelled', 'Cancelada'],
  ['rescheduled', 'Remarcada'],
];

interface LessonsState {
  items: PracticalLessonDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  from: string;
  to: string;
  status: string;
  instructorId: string;
  loading: boolean;
  error: string | null;
}

interface FormOptions {
  students: StudentDto[];
  instructors: InstructorDto[];
  vehicles: VehicleDto[];
  categories: CategoryDto[];
}

/** Agenda de aulas práticas. Admin agenda/remarca/cancela; instrutor inicia/conclui; aluno só consulta. */
export class LessonsPage {
  private readonly state: LessonsState;
  private feedbackEl: HTMLElement | null = null;
  private formHost: HTMLElement | null = null;
  private tableHost: HTMLElement | null = null;
  private instructorFilter: HTMLSelectElement | null = null;
  private options: FormOptions | null = null;
  private destroyed = false;

  constructor(
    private readonly container: HTMLElement,
    private readonly role: RoleCode,
    private readonly service = new LessonsService(),
  ) {
    this.state = {
      items: [],
      page: 1,
      pageSize: 10,
      total: 0,
      totalPages: 1,
      from: LessonsPage.todayInputValue(),
      to: '',
      status: '',
      instructorId: '',
      loading: true,
      error: null,
    };
  }

  render(): void {
    clearElement(this.container);
    this.feedbackEl = createElement('div', 'mb-3');
    this.feedbackEl.setAttribute('aria-live', 'polite');

    const header = createElement(
      'div',
      'd-flex flex-wrap justify-content-between align-items-start gap-2 mb-4',
    );
    const title = createElement('div');
    title.append(
      createElement('h1', 'h3 mb-1', 'Agenda de aulas práticas'),
      createElement(
        'p',
        'text-secondary mb-0',
        this.role === 'admin'
          ? 'Agende, remarque e acompanhe aulas. Pré-requisitos, conflitos, manutenção e clima são validados no agendamento.'
          : this.role === 'instructor'
            ? 'Suas aulas. Registre o início e a conclusão de cada uma.'
            : 'Suas aulas práticas agendadas e realizadas.',
      ),
    );
    header.append(title);
    if (this.role === 'admin') {
      const btn = createElement('button', 'btn btn-primary', 'Agendar aula');
      btn.type = 'button';
      btn.addEventListener('click', () => void this.openForm(null));
      header.append(btn);
    }

    this.formHost = createElement('div');
    this.tableHost = createElement('div');
    this.container.append(
      header,
      this.feedbackEl,
      this.formHost,
      this.buildFilters(),
      this.tableHost,
    );
    void this.load();
    if (this.role === 'admin') void this.loadInstructorFilter();
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  // ------------------------------------------------------------------ filtros / listagem

  private buildFilters(): HTMLElement {
    const form = createElement('div', 'card border-0 shadow-sm mb-3');
    const body = createElement('div', 'card-body row g-3 align-items-end');

    const from = this.dateInput('De', this.state.from, (v) => {
      this.state.from = v;
    });
    const to = this.dateInput('Até', this.state.to, (v) => {
      this.state.to = v;
    });

    const statusCol = createElement('div', 'col-12 col-md-3');
    const statusLabel = createElement('label', 'form-label small', 'Status');
    statusLabel.htmlFor = 'lessons-filter-status';
    const status = createElement('select', 'form-select');
    status.id = 'lessons-filter-status';
    for (const [value, text] of STATUS_FILTERS) this.addOption(status, value, text);
    status.value = this.state.status;
    status.addEventListener('change', () => {
      this.state.status = status.value;
    });
    statusCol.append(statusLabel, status);

    body.append(from, to, statusCol);

    if (this.role === 'admin') {
      const col = createElement('div', 'col-12 col-md-3');
      const label = createElement('label', 'form-label small', 'Instrutor');
      label.htmlFor = 'lessons-filter-instructor';
      const select = createElement('select', 'form-select');
      select.id = 'lessons-filter-instructor';
      this.addOption(select, '', 'Todos os instrutores');
      select.addEventListener('change', () => {
        this.state.instructorId = select.value;
      });
      this.instructorFilter = select;
      col.append(label, select);
      body.append(col);
    }

    const actions = createElement('div', 'col-12 col-md-auto d-flex gap-2');
    const apply = createElement('button', 'btn btn-outline-primary', 'Filtrar');
    apply.type = 'button';
    apply.addEventListener('click', () => {
      this.state.page = 1;
      void this.load();
    });
    const clear = createElement('button', 'btn btn-outline-secondary', 'Limpar');
    clear.type = 'button';
    clear.addEventListener('click', () => {
      this.state.from = '';
      this.state.to = '';
      this.state.status = '';
      this.state.instructorId = '';
      this.state.page = 1;
      this.render();
    });
    actions.append(apply, clear);
    body.append(actions);
    form.append(body);
    return form;
  }

  private dateInput(labelText: string, value: string, onChange: (v: string) => void): HTMLElement {
    const col = createElement('div', 'col-6 col-md-2');
    const id = `lessons-filter-${labelText === 'De' ? 'from' : 'to'}`;
    const label = createElement('label', 'form-label small', labelText);
    label.htmlFor = id;
    const input = createElement('input', 'form-control');
    input.id = id;
    input.type = 'date';
    input.value = value;
    input.addEventListener('change', () => onChange(input.value));
    col.append(label, input);
    return col;
  }

  private async loadInstructorFilter(): Promise<void> {
    const result = await collectPaged<InstructorDto>((page, pageSize) =>
      new InstructorsService().list({ page, pageSize }),
    );
    if (this.destroyed || !result.ok || !this.instructorFilter) return;
    for (const instructor of result.data)
      this.addOption(this.instructorFilter, instructor.id, instructor.fullName);
    this.instructorFilter.value = this.state.instructorId;
  }

  private async load(): Promise<void> {
    this.state.loading = true;
    this.state.error = null;
    this.renderTable();
    const from = this.state.from ? fromDatetimeLocalValue(`${this.state.from}T00:00`) : null;
    const to = this.state.to ? fromDatetimeLocalValue(`${this.state.to}T23:59`) : null;
    try {
      const result = await this.service.list({
        page: this.state.page,
        pageSize: this.state.pageSize,
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(this.state.status ? { status: this.state.status as PracticalLessonDto['status'] } : {}),
        ...(this.state.instructorId ? { instructorId: this.state.instructorId } : {}),
      });
      if (this.destroyed) return;
      if (!result.ok) {
        this.state.error = result.error.message || 'Não foi possível carregar a agenda.';
      } else {
        this.state.items = [...result.data.items];
        this.state.total = result.data.total;
        this.state.totalPages = result.data.totalPages;
      }
    } catch {
      if (this.destroyed) return;
      this.state.error = 'Não foi possível carregar a agenda.';
    }
    this.state.loading = false;
    this.renderTable();
  }

  private renderTable(): void {
    const host = this.tableHost;
    if (!host) return;
    clearElement(host);
    if (this.state.loading) {
      host.append(createLoadingState('Carregando aulas...'));
      return;
    }
    if (this.state.error) {
      host.append(createErrorState(this.state.error, () => void this.load()));
      return;
    }
    if (this.state.items.length === 0) {
      host.append(createEmptyState('Nenhuma aula encontrada para os filtros informados.'));
      return;
    }

    const wrap = createElement('div', 'table-responsive card border-0 shadow-sm');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const thead = createElement('thead', 'table-light');
    const headRow = createElement('tr');
    for (const col of [
      'Início',
      'Fim',
      'Aluno',
      'Instrutor',
      'Veículo',
      'Cat.',
      'Status',
      'Ações',
    ]) {
      const th = createElement('th', '', col);
      th.scope = 'col';
      headRow.append(th);
    }
    thead.append(headRow);
    const tbody = createElement('tbody');
    for (const lesson of this.state.items) tbody.append(this.renderRow(lesson));
    table.append(thead, tbody);
    wrap.append(table);

    const footer = createElement('div', 'd-flex justify-content-between align-items-center mt-3');
    footer.append(
      createElement('span', 'small text-secondary', `${this.state.total} aula(s)`),
      this.buildPagination(),
    );
    host.append(wrap, footer);
  }

  private renderRow(lesson: PracticalLessonDto): HTMLTableRowElement {
    const tr = createElement('tr');
    const cell = (text: string): HTMLTableCellElement => createElement('td', '', text);
    const badgeCell = createElement('td');
    badgeCell.append(
      createElement(
        'span',
        `badge ${lessonStatusBadgeClass(lesson.status)}`,
        lessonStatusLabel(lesson.status),
      ),
    );
    tr.append(
      cell(formatDateTimeBr(lesson.startAt)),
      cell(formatDateTimeBr(lesson.endAt)),
      cell(lesson.studentName),
      cell(lesson.instructorName),
      cell(lesson.vehiclePlate),
      cell(lesson.categoryCode),
      badgeCell,
    );
    const actions = createElement('td', 'text-nowrap');
    const add = (label: string, variant: string, handler: () => void): void => {
      const btn = createElement('button', `btn btn-sm btn-outline-${variant} me-1`, label);
      btn.type = 'button';
      btn.addEventListener('click', handler);
      actions.append(btn);
    };
    const canRun = this.role === 'admin' || this.role === 'instructor';
    if (lesson.status === 'scheduled') {
      if (canRun) add('Iniciar', 'primary', () => void this.changeStatus(lesson, 'in_progress'));
      if (this.role === 'admin') {
        add('Remarcar', 'secondary', () => void this.openForm(lesson));
        add('Cancelar', 'danger', () => void this.changeStatus(lesson, 'cancelled'));
      }
    } else if (lesson.status === 'completed') {
      if (canRun) add('Avaliar', 'success', () => this.openEvaluation(lesson));
    } else if (lesson.status === 'in_progress') {
      if (canRun) add('Concluir', 'success', () => void this.changeStatus(lesson, 'completed'));
      if (this.role === 'admin')
        add('Cancelar', 'danger', () => void this.changeStatus(lesson, 'cancelled'));
    }
    tr.append(actions);
    return tr;
  }

  private buildPagination(): HTMLElement {
    const nav = createElement('div', 'd-flex align-items-center gap-2');
    const prev = createElement('button', 'btn btn-sm btn-outline-secondary', 'Anterior');
    prev.type = 'button';
    prev.disabled = this.state.page <= 1;
    prev.addEventListener('click', () => {
      this.state.page -= 1;
      void this.load();
    });
    const next = createElement('button', 'btn btn-sm btn-outline-secondary', 'Próxima');
    next.type = 'button';
    next.disabled = this.state.page >= this.state.totalPages;
    next.addEventListener('click', () => {
      this.state.page += 1;
      void this.load();
    });
    nav.append(
      prev,
      createElement('span', 'small', `Página ${this.state.page} de ${this.state.totalPages}`),
      next,
    );
    return nav;
  }

  // ------------------------------------------------------------------ status

  private async changeStatus(
    lesson: PracticalLessonDto,
    status: 'in_progress' | 'completed' | 'cancelled',
  ): Promise<void> {
    if (status === 'cancelled') {
      const ok = await confirmDialog({
        title: 'Cancelar aula',
        message: `Cancelar a aula de ${lesson.studentName} em ${formatDateTimeBr(lesson.startAt)}?`,
        confirmLabel: 'Cancelar aula',
      });
      if (!ok) return;
    }
    const result = await this.service.updateStatus({ id: lesson.id, status });
    if (this.destroyed) return;
    if (!result.ok) {
      this.feedback(result.error.message, 'danger');
      return;
    }
    this.feedback(`Aula ${lessonStatusLabel(result.data.status).toLowerCase()}.`, 'success');
    await this.load();
  }

  // ------------------------------------------------------------------ avaliação pós-aula

  private openEvaluation(lesson: PracticalLessonDto): void {
    const host = this.formHost;
    if (!host) return;
    clearElement(host);
    const card = createElement('section', 'card border-0 shadow-sm mb-4');
    const form = createElement('form', 'card-body row g-3');
    form.noValidate = true;
    form.setAttribute('aria-label', 'Avaliar aula');
    form.append(createElement('h2', 'h5 col-12 mb-0', `Avaliar aula de ${lesson.studentName}`));

    const controls: Record<string, HTMLInputElement | HTMLTextAreaElement> = {};
    const add = (
      id: string,
      label: string,
      el: HTMLInputElement | HTMLTextAreaElement,
      col: string,
    ): void => {
      const wrap = createElement('div', col);
      const lab = createElement('label', 'form-label', label);
      el.id = `evaluation-${id}`;
      lab.htmlFor = el.id;
      controls[id] = el;
      wrap.append(lab, el);
      form.append(wrap);
    };
    const score = createElement('input', 'form-control');
    score.type = 'number';
    score.min = '0';
    score.max = '10';
    score.step = '0.5';
    add('score', 'Nota (0 a 10)', score, 'col-12 col-md-3');
    const text = (rows = 2): HTMLTextAreaElement => {
      const t = createElement('textarea', 'form-control');
      t.rows = rows;
      t.maxLength = 1000;
      return t;
    };
    add('strengths', 'Pontos fortes', text(), 'col-12 col-md-4');
    add('weaknesses', 'A melhorar', text(), 'col-12 col-md-5');
    add('notes', 'Observações', text(), 'col-12');

    const feedback = createElement('div', 'col-12');
    feedback.setAttribute('aria-live', 'polite');
    const actions = createElement('div', 'col-12 d-flex gap-2');
    const submit = createElement('button', 'btn btn-primary', 'Registrar avaliação');
    submit.type = 'submit';
    const close = createElement('button', 'btn btn-outline-secondary', 'Fechar');
    close.type = 'button';
    close.addEventListener('click', () => clearElement(host));
    actions.append(submit, close);
    form.append(feedback, actions);

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      score.classList.remove('is-invalid');
      const value = Number(score.value);
      if (score.value.trim() === '' || !Number.isFinite(value) || value < 0 || value > 10) {
        score.classList.add('is-invalid');
        score.focus();
        showAlert(feedback, 'Informe uma nota entre 0 e 10.', 'danger');
        return;
      }
      submit.disabled = true;
      const optional = (id: string): string | null => controls[id]?.value.trim() || null;
      void window.api.evaluations
        .create({
          lessonId: lesson.id,
          score: value,
          strengths: optional('strengths'),
          weaknesses: optional('weaknesses'),
          notes: optional('notes'),
        })
        .then((result) => {
          if (this.destroyed) return;
          if (!result.ok) {
            showAlert(feedback, result.error.message, 'danger');
            return;
          }
          clearElement(host);
          this.feedback('Avaliação registrada. O aluno foi notificado.', 'success');
        })
        .catch(() => showAlert(feedback, 'Não foi possível registrar a avaliação.', 'danger'))
        .finally(() => {
          submit.disabled = false;
        });
    });
    card.append(form);
    host.append(card);
    score.focus();
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ------------------------------------------------------------------ formulário (agendar / remarcar)

  private async openForm(lesson: PracticalLessonDto | null): Promise<void> {
    if (this.role !== 'admin' || !this.formHost) return;
    if (lesson === null && !(await this.ensureOptions())) return;
    this.renderForm(lesson);
    this.formHost.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  private async ensureOptions(): Promise<boolean> {
    if (this.options) return true;
    try {
      const [students, instructors, vehicles, categories] = await Promise.all([
        collectPaged<StudentDto>((page, pageSize) =>
          new StudentsService().list({ page, pageSize }),
        ),
        collectPaged<InstructorDto>((page, pageSize) =>
          new InstructorsService().list({ page, pageSize }),
        ),
        collectPaged<VehicleDto>((page, pageSize) =>
          new VehiclesService().list({ page, pageSize }),
        ),
        new CategoriesService().list(),
      ]);
      const failed = [students, instructors, vehicles, categories].find((r) => !r.ok);
      if (failed && !failed.ok) {
        this.feedback(
          failed.error.message || 'Não foi possível carregar os cadastros do formulário.',
          'danger',
        );
        return false;
      }
      if (!students.ok || !instructors.ok || !vehicles.ok || !categories.ok) return false;
      this.options = {
        students: students.data.filter((s) => s.status === 'active'),
        instructors: instructors.data.filter((i) => i.isActive),
        vehicles: vehicles.data.filter((v) => v.status === 'available'),
        categories: categories.data.filter((c) => c.isActive),
      };
      return true;
    } catch {
      this.feedback('Não foi possível carregar os cadastros do formulário.', 'danger');
      return false;
    }
  }

  private renderForm(lesson: PracticalLessonDto | null): void {
    const host = this.formHost;
    if (!host) return;
    clearElement(host);
    const rescheduling = lesson !== null;

    const card = createElement('section', 'card border-0 shadow-sm mb-4');
    const body = createElement('form', 'card-body row g-3');
    body.noValidate = true;
    body.setAttribute('aria-label', rescheduling ? 'Remarcar aula' : 'Agendar aula');
    body.append(
      createElement(
        'h2',
        'h5 col-12 mb-0',
        rescheduling ? `Remarcar aula de ${lesson.studentName}` : 'Agendar aula prática',
      ),
    );

    const fields: Record<string, HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement> = {};
    const select = (
      id: string,
      label: string,
      entries: ReadonlyArray<readonly [string, string]>,
    ): void => {
      const col = createElement('div', 'col-12 col-md-6');
      const lab = createElement('label', 'form-label', label);
      lab.htmlFor = `lesson-${id}`;
      const el = createElement('select', 'form-select');
      el.id = `lesson-${id}`;
      this.addOption(el, '', 'Selecione...');
      for (const [value, text] of entries) this.addOption(el, value, text);
      fields[id] = el;
      col.append(lab, el);
      body.append(col);
    };

    if (!rescheduling && this.options) {
      select(
        'studentId',
        'Aluno',
        this.options.students.map((s) => [s.id, s.fullName] as const),
      );
      select(
        'instructorId',
        'Instrutor',
        this.options.instructors.map((i) => [i.id, i.fullName] as const),
      );
      select(
        'vehicleId',
        'Veículo',
        this.options.vehicles.map((v) => [v.id, `${v.plate} — ${v.brand} ${v.model}`] as const),
      );
      select(
        'categoryId',
        'Categoria da aula',
        this.options.categories.map((c) => [c.id, categoryOptionLabel(c)] as const),
      );
    }

    const datetime = (id: string, label: string, value: string): void => {
      const col = createElement('div', 'col-12 col-md-6');
      const lab = createElement('label', 'form-label', label);
      lab.htmlFor = `lesson-${id}`;
      const el = createElement('input', 'form-control');
      el.id = `lesson-${id}`;
      el.type = 'datetime-local';
      el.value = value;
      fields[id] = el;
      col.append(lab, el);
      body.append(col);
    };
    datetime('startAt', 'Início', rescheduling ? toDatetimeLocalValue(lesson.startAt) : '');
    datetime('endAt', 'Fim', rescheduling ? toDatetimeLocalValue(lesson.endAt) : '');

    const textCol = createElement('div', 'col-12');
    const textLabel = createElement(
      'label',
      'form-label',
      rescheduling ? 'Motivo da remarcação' : 'Observações',
    );
    textLabel.htmlFor = 'lesson-text';
    const text = createElement('textarea', 'form-control');
    text.id = 'lesson-text';
    text.rows = 2;
    text.maxLength = rescheduling ? 255 : 1000;
    fields.text = text;
    textCol.append(textLabel, text);
    body.append(textCol);

    const formFeedback = createElement('div', 'col-12');
    formFeedback.setAttribute('aria-live', 'polite');
    const buttons = createElement('div', 'col-12 d-flex gap-2');
    const submit = createElement(
      'button',
      'btn btn-primary',
      rescheduling ? 'Remarcar' : 'Agendar',
    );
    submit.type = 'submit';
    const cancel = createElement('button', 'btn btn-outline-secondary', 'Fechar');
    cancel.type = 'button';
    cancel.addEventListener('click', () => clearElement(host));
    buttons.append(submit, cancel);
    body.append(formFeedback, buttons);

    body.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.submit(lesson, fields, formFeedback, submit);
    });
    card.append(body);
    host.append(card);
    (Object.values(fields)[0] as HTMLElement | undefined)?.focus();
  }

  private async submit(
    lesson: PracticalLessonDto | null,
    fields: Record<string, HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
    feedback: HTMLElement,
    submitBtn: HTMLButtonElement,
  ): Promise<void> {
    for (const el of Object.values(fields)) el.classList.remove('is-invalid');
    const value = (id: string): string => fields[id]?.value.trim() ?? '';
    const invalid = (id: string, message: string): void => {
      fields[id]?.classList.add('is-invalid');
      fields[id]?.focus();
      showAlert(feedback, message, 'danger');
    };

    if (lesson === null) {
      for (const [id, name] of [
        ['studentId', 'o aluno'],
        ['instructorId', 'o instrutor'],
        ['vehicleId', 'o veículo'],
        ['categoryId', 'a categoria'],
      ] as const) {
        if (!value(id)) return invalid(id, `Selecione ${name}.`);
      }
    }
    const startAt = fromDatetimeLocalValue(value('startAt'));
    const endAt = fromDatetimeLocalValue(value('endAt'));
    if (!startAt) return invalid('startAt', 'Informe a data e hora de início.');
    if (!endAt) return invalid('endAt', 'Informe a data e hora de término.');
    if (new Date(endAt) <= new Date(startAt))
      return invalid('endAt', 'O término deve ser depois do início.');

    submitBtn.disabled = true;
    const send = (confirmWeatherUnavailable: boolean): Promise<ApiResult<PracticalLessonDto>> =>
      lesson === null
        ? this.service.schedule({
            studentId: value('studentId'),
            instructorId: value('instructorId'),
            vehicleId: value('vehicleId'),
            categoryId: value('categoryId'),
            startAt,
            endAt,
            ...(value('text') ? { notes: value('text') } : {}),
            ...(confirmWeatherUnavailable ? { confirmWeatherUnavailable: true } : {}),
          })
        : this.service.reschedule({
            id: lesson.id,
            startAt,
            endAt,
            ...(value('text') ? { reason: value('text') } : {}),
            ...(confirmWeatherUnavailable ? { confirmWeatherUnavailable: true } : {}),
          });

    try {
      let result = await send(false);
      if (
        !result.ok &&
        getBusinessCode(result.error.details) === 'WEATHER_UNAVAILABLE_CONFIRMATION_REQUIRED'
      ) {
        const confirmed = await confirmDialog({
          title: 'Previsão do tempo indisponível',
          message: `${result.error.message} Deseja seguir mesmo assim?`,
          confirmLabel: 'Seguir sem previsão',
          confirmVariant: 'primary',
        });
        if (confirmed) result = await send(true);
      }
      if (this.destroyed) return;
      if (!result.ok) {
        const field = getFieldFromErrorDetails(result.error.details);
        if (field && fields[field]) fields[field].classList.add('is-invalid');
        showAlert(feedback, result.error.message, 'danger');
        if (getBusinessCode(result.error.details) === 'WEATHER_FLOOD_RESCHEDULE') await this.load();
        return;
      }
      if (this.formHost) clearElement(this.formHost);
      const warning = result.data.weatherWarning;
      this.feedback(
        warning
          ? `${lesson ? 'Aula remarcada' : 'Aula agendada'}. ${warning}`
          : lesson
            ? 'Aula remarcada.'
            : 'Aula agendada.',
        warning ? 'warning' : 'success',
      );
      await this.load();
    } catch {
      if (!this.destroyed)
        showAlert(feedback, 'Não foi possível concluir a operação. Tente novamente.', 'danger');
    } finally {
      submitBtn.disabled = false;
    }
  }

  // ------------------------------------------------------------------ utilitários

  private addOption(select: HTMLSelectElement, value: string, text: string): void {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    select.append(option);
  }

  private feedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (this.feedbackEl) showAlert(this.feedbackEl, message, variant);
  }

  private static todayInputValue(): string {
    const d = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
}
