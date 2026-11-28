import type {
  CategoryDto,
  Paged,
  StudentCreateInputDto,
  StudentDto,
  StudentListQueryDto,
  StudentStatus,
  StudentUpdateInputDto,
  UserDto,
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
  debounce,
  formatCpf,
  getErrorMessage,
  getFieldFromErrorDetails,
  statusBadgeClass,
  statusLabel,
} from '../components/ui';
import { CategoriesService } from '../services/categoriesService';
import { StudentsService } from '../services/studentsService';
import { UsersService } from '../services/usersService';

interface StudentsPageState {
  items: StudentDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  loading: boolean;
  error: string | null;
  editing: StudentDto | null;
}

export class StudentsPage {
  private readonly container: HTMLElement;
  private readonly service: StudentsService;
  private state: StudentsPageState = {
    items: [],
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
    search: '',
    loading: true,
    error: null,
    editing: null,
  };
  private feedbackEl: HTMLElement | null = null;
  private tableHost: HTMLElement | null = null;
  private formWrap: HTMLElement | null = null;
  private categories: CategoryDto[] = [];
  private users: UserDto[] = [];
  private lookupsLoaded = false;
  private lookupsPromise: Promise<boolean> | null = null;
  private destroyed = false;

  constructor(
    container: HTMLElement,
    service = new StudentsService(),
    private readonly categoryService = new CategoriesService(),
    private readonly userService = new UsersService(),
  ) {
    this.container = container;
    this.service = service;
  }

  render(): void {
    clearElement(this.container);
    this.feedbackEl = createElement('div', 'mb-3');
    this.feedbackEl.setAttribute('aria-live', 'polite');

    const header = createElement('div', 'd-flex flex-wrap justify-content-between align-items-start gap-2 mb-4');
    const titleWrap = createElement('div');
    titleWrap.append(
      createElement('h1', 'h3 mb-1', 'Alunos'),
      createElement('p', 'text-secondary mb-0', 'Cadastre e gerencie alunos da autoescola. Apenas administradores podem acessar esta área.'),
    );
    const newBtn = createElement('button', 'btn btn-primary', 'Novo aluno');
    newBtn.type = 'button';
    newBtn.addEventListener('click', () => this.openCreateForm());
    header.append(titleWrap, newBtn);

    const card = createElement('section', 'card border-0 shadow-sm');
    const body = createElement('div', 'card-body');
    this.tableHost = createElement('div');
    body.append(this.buildToolbar(), this.feedbackEl, this.tableHost);
    card.append(body);

    this.formWrap = createElement('div', 'mt-4');
    this.container.append(header, card, this.formWrap);
    void this.loadLookups();
    void this.load();
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  private buildToolbar(): HTMLElement {
    const toolbar = createElement('div', 'row g-2 mb-3 align-items-end');
    const searchCol = createElement('div', 'col-12 col-md-6 col-lg-4');
    const label = createElement('label', 'form-label', 'Buscar');
    label.htmlFor = 'students-search';
    const input = document.createElement('input');
    input.id = 'students-search';
    input.type = 'search';
    input.className = 'form-control';
    input.placeholder = 'Nome, CPF ou e-mail';
    input.value = this.state.search;
    input.addEventListener('input', debounce(() => {
      this.state.search = input.value.trim();
      this.state.page = 1;
      void this.load();
    }, 300));
    searchCol.append(label, input);
    const infoCol = createElement('div', 'col-12 col-md-6 col-lg-8 text-md-end small text-secondary');
    infoCol.id = 'students-count';
    toolbar.append(searchCol, infoCol);
    return toolbar;
  }

  private async load(): Promise<void> {
    this.state.loading = true;
    this.state.error = null;
    this.renderTable();
    const query: StudentListQueryDto = { page: this.state.page, pageSize: this.state.pageSize, search: this.state.search || undefined };
    try {
      const result = await this.service.list(query);
      if (this.destroyed) return;
      if (!result.ok) {
        this.state.error = result.error.message || 'Não foi possível carregar os alunos.';
        this.state.items = [];
      } else {
        this.applyPage(result.data);
      }
    } catch {
      if (!this.destroyed) {
        this.state.error = 'Não foi possível conectar ao processo principal.';
        this.state.items = [];
      }
    } finally {
      if (!this.destroyed) {
        this.state.loading = false;
        this.renderTable();
      }
    }
  }

  private applyPage(data: Paged<StudentDto>): void {
    this.state.items = [...data.items];
    this.state.page = data.page;
    this.state.pageSize = data.pageSize;
    this.state.total = data.total;
    this.state.totalPages = data.totalPages || 1;
    this.state.error = null;
  }

  private async loadLookups(force = false): Promise<boolean> {
    if (this.lookupsLoaded && !force) return true;
    if (this.lookupsPromise) return this.lookupsPromise;

    const promise = (async () => {
      try {
        const [categoriesResult, usersResult] = await Promise.all([
          this.categoryService.list(),
          collectPaged<UserDto>((page, pageSize) => this.userService.list({ page, pageSize })),
        ]);
        if (this.destroyed) return false;
        if (!categoriesResult.ok) {
          this.showPageFeedback(
            categoriesResult.error.message || 'Não foi possível carregar as categorias.',
            'danger',
          );
          return false;
        }
        if (!usersResult.ok) {
          this.showPageFeedback(
            usersResult.error.message || 'Não foi possível carregar os usuários.',
            'danger',
          );
          return false;
        }
        this.categories = [...categoriesResult.data];
        this.users = usersResult.data;
        this.lookupsLoaded = true;
        return true;
      } catch {
        if (!this.destroyed) {
          this.showPageFeedback('Não foi possível carregar categorias e usuários.', 'danger');
        }
        return false;
      } finally {
        this.lookupsPromise = null;
      }
    })();

    this.lookupsPromise = promise;
    return promise;
  }

  private renderTable(): void {
    if (!this.tableHost) return;
    clearElement(this.tableHost);
    this.updateCount();
    if (this.state.loading) { this.tableHost.append(createLoadingState('Carregando alunos...')); return; }
    if (this.state.error) { this.tableHost.append(createErrorState(this.state.error, () => void this.load())); return; }
    if (this.state.items.length === 0) {
      this.tableHost.append(createEmptyState(this.state.search ? 'Nenhum aluno encontrado para a busca.' : 'Nenhum aluno cadastrado.'));
      this.tableHost.append(this.buildPagination());
      return;
    }

    const responsive = createElement('div', 'table-responsive');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['Nome', 'CPF', 'E-mail', 'Telefone', 'Status', 'Ações'].forEach((h, i) => {
      const th = document.createElement('th');
      th.scope = 'col'; th.textContent = h;
      if (i === 5) th.className = 'text-end';
      hr.append(th);
    });
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const s of this.state.items) tbody.append(this.renderRow(s));
    table.append(thead, tbody);
    responsive.append(table);
    this.tableHost.append(responsive, this.buildPagination());
  }

  private renderRow(s: StudentDto): HTMLTableRowElement {
    const tr = document.createElement('tr');
    const td = (text: string) => { const c = document.createElement('td'); c.textContent = text; return c; };
    tr.append(td(s.fullName), td(formatCpf(s.cpf)), td(s.email ?? '—'), td(s.phone ?? '—'));
    const statusTd = document.createElement('td');
    const badge = createElement('span', `badge ${statusBadgeClass(s.status)}`, statusLabel(s.status));
    statusTd.append(badge);
    const actionsTd = document.createElement('td');
    actionsTd.className = 'text-end';
    const actions = createElement('div', 'btn-group btn-group-sm');
    const edit = createElement('button', 'btn btn-outline-primary', 'Editar');
    edit.type = 'button'; edit.setAttribute('aria-label', `Editar aluno ${s.fullName}`);
    edit.addEventListener('click', () => this.openEditForm(s));
    const del = createElement('button', 'btn btn-outline-danger', 'Excluir');
    del.type = 'button'; del.setAttribute('aria-label', `Excluir aluno ${s.fullName}`);
    del.addEventListener('click', () => void this.handleDelete(s));
    actions.append(edit, del); actionsTd.append(actions);
    tr.append(statusTd, actionsTd);
    return tr;
  }

  private updateCount(): void {
    const el = this.container.querySelector<HTMLElement>('#students-count');
    if (!el) return;
    if (this.state.loading || this.state.error) { el.textContent = ''; return; }
    const start = this.state.total === 0 ? 0 : (this.state.page - 1) * this.state.pageSize + 1;
    const end = Math.min(this.state.page * this.state.pageSize, this.state.total);
    el.textContent = `${start}-${end} de ${this.state.total} aluno(s)`;
  }

  private buildPagination(): HTMLElement {
    const nav = createElement('nav', 'd-flex justify-content-between align-items-center mt-3 gap-2 flex-wrap');
    nav.setAttribute('aria-label', 'Paginação de alunos');
    nav.append(createElement('span', 'small text-secondary', `Página ${this.state.page} de ${this.state.totalPages}`));
    const buttons = createElement('div', 'btn-group btn-group-sm');
    const prev = createElement('button', 'btn btn-outline-secondary', 'Anterior');
    prev.type = 'button'; prev.disabled = this.state.page <= 1 || this.state.loading;
    prev.addEventListener('click', () => { this.state.page -= 1; void this.load(); });
    const next = createElement('button', 'btn btn-outline-secondary', 'Próxima');
    next.type = 'button'; next.disabled = this.state.page >= this.state.totalPages || this.state.loading;
    next.addEventListener('click', () => { this.state.page += 1; void this.load(); });
    buttons.append(prev, next); nav.append(buttons);
    return nav;
  }

  private openCreateForm(): void { void this.prepareForm(null); }
  private openEditForm(s: StudentDto): void { void this.prepareForm(s); }
  private closeForm(): void { this.state.editing = null; if (this.formWrap) clearElement(this.formWrap); }

  private async prepareForm(student: StudentDto | null): Promise<void> {
    const ready = await this.loadLookups();
    if (!ready || this.destroyed) return;
    this.state.editing = student;
    this.renderForm(student);
  }

  private renderForm(s: StudentDto | null): void {
    if (!this.formWrap) return;
    clearElement(this.formWrap);
    const card = createElement('section', 'card border-primary border-opacity-25 shadow-sm');
    card.setAttribute('aria-labelledby', 'student-form-title');
    const body = createElement('div', 'card-body');
    const title = createElement('h2', 'h5 mb-3', s ? 'Editar aluno' : 'Novo aluno');
    title.id = 'student-form-title';
    const feedback = createElement('div', 'mb-3');
    feedback.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'row g-3';

    const fullName = this.textField('student-name', 'Nome completo', s?.fullName ?? '', true, 'col-12 col-md-6');
    const cpf = this.textField('student-cpf', 'CPF', s?.cpf ?? '', true, 'col-12 col-md-3');
    cpf.input.placeholder = '000.000.000-00';
    cpf.input.inputMode = 'numeric';
    const birthDate = this.textField('student-birth', 'Data de nascimento', s?.birthDate ?? '', false, 'col-12 col-md-3', 'date');
    const email = this.textField('student-email', 'E-mail', s?.email ?? '', false, 'col-12 col-md-4', 'email');
    const phone = this.textField('student-phone', 'Telefone', s?.phone ?? '', false, 'col-12 col-md-4', 'tel');
    const status = this.selectField('student-status', 'Status', s?.status ?? 'active', true, 'col-12 col-md-4', [
      ['active', 'Ativo'], ['inactive', 'Inativo'], ['completed', 'Concluído'], ['cancelled', 'Cancelado'],
    ]);
    const cep = this.textField('student-cep', 'CEP', s?.cep ?? '', false, 'col-12 col-md-3');
    const street = this.textField('student-street', 'Logradouro', s?.street ?? '', false, 'col-12 col-md-5');
    const number = this.textField('student-number', 'Número', s?.number ?? '', false, 'col-12 col-md-2');
    const complement = this.textField('student-complement', 'Complemento', s?.complement ?? '', false, 'col-12 col-md-2');
    const neighborhood = this.textField('student-neighborhood', 'Bairro', s?.neighborhood ?? '', false, 'col-12 col-md-4');
    const city = this.textField('student-city', 'Cidade', s?.city ?? '', false, 'col-12 col-md-4');
    const state = this.textField('student-state', 'UF', s?.state ?? '', false, 'col-12 col-md-2');
    state.input.maxLength = 2;
    const cepHint = createElement('div', 'form-text');
    cepHint.setAttribute('aria-live', 'polite');
    const cepBtn = createElement('button', 'btn btn-outline-secondary btn-sm mt-2', 'Buscar endereço');
    cepBtn.type = 'button';
    cepBtn.addEventListener('click', () => {
      void this.fillAddressFromCep(
        { cep: cep.input, street: street.input, complement: complement.input, neighborhood: neighborhood.input, city: city.input, state: state.input },
        cepHint,
        cepBtn,
      );
    });
    cep.col.append(cepBtn, cepHint);
    const categoryOptions: [string, string][] = [['', 'Sem categoria']];
    for (const category of this.categories) {
      if (!category.isActive && category.id !== s?.desiredCategoryId) continue;
      categoryOptions.push([
        category.id,
        `${categoryOptionLabel(category)}${category.isActive ? '' : ' (inativa)'}`,
      ]);
    }
    const desiredCategoryId = this.selectField(
      'student-category',
      'Categoria desejada',
      s?.desiredCategoryId ?? '',
      false,
      'col-12 col-md-3',
      categoryOptions,
    );
    const userOptions: [string, string][] = [['', 'Sem vínculo']];
    for (const user of this.users) {
      if (user.role !== 'student') continue;
      if (!user.isActive && user.id !== s?.userId) continue;
      userOptions.push([
        user.id,
        `${user.name} (${user.email})${user.isActive ? '' : ' (inativo)'}`,
      ]);
    }
    if (s?.userId && !this.users.some((user) => user.id === s.userId)) {
      userOptions.push([s.userId, 'Usuário vinculado atual (indisponível)']);
    }
    const userId = this.selectField(
      'student-user-id',
      'Usuário vinculado',
      s?.userId ?? '',
      false,
      'col-12 col-md-5',
      userOptions,
    );

    const notesCol = createElement('div', 'col-12');
    const notesLbl = createElement('label', 'form-label', 'Observações');
    notesLbl.htmlFor = 'student-notes';
    const notes = document.createElement('textarea');
    notes.id = 'student-notes'; notes.className = 'form-control'; notes.rows = 2; notes.value = s?.notes ?? '';
    notesCol.append(notesLbl, notes);

    const actions = createElement('div', 'col-12 d-flex gap-2 justify-content-end');
    const cancel = createElement('button', 'btn btn-outline-secondary', 'Cancelar');
    cancel.type = 'button'; cancel.addEventListener('click', () => this.closeForm());
    const submit = createElement('button', 'btn btn-primary', s ? 'Salvar alterações' : 'Criar aluno');
    submit.type = 'submit';
    actions.append(cancel, submit);

    form.append(
      fullName.col, cpf.col, birthDate.col, email.col, phone.col, status.col,
      cep.col, street.col, number.col, complement.col, neighborhood.col, city.col, state.col, desiredCategoryId.col,
      userId.col, notesCol, actions,
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.handleSubmit(s, { fullName, cpf, birthDate, email, phone, status, cep, street, number, complement, neighborhood, city, state, desiredCategoryId, userId, notes }, feedback, submit);
    });

    body.append(title, feedback, form);
    card.append(body);
    this.formWrap.append(card);
    fullName.input.focus();
  }

  /** Preenche o endereço via ViaCEP (consulta feita no main). Falha mantém os campos editáveis. */
  private async fillAddressFromCep(
    fields: Record<'cep' | 'street' | 'complement' | 'neighborhood' | 'city' | 'state', HTMLInputElement>,
    hint: HTMLElement,
    button: HTMLButtonElement,
  ): Promise<void> {
    const setHint = (text: string, cls: string): void => { hint.textContent = text; hint.className = `form-text ${cls}`; };
    if (fields.cep.value.replace(/\D/g, '').length !== 8) {
      fields.cep.classList.add('is-invalid');
      setHint('Informe um CEP com 8 dígitos para buscar.', 'text-danger');
      return;
    }
    fields.cep.classList.remove('is-invalid');
    button.disabled = true;
    setHint('Consultando CEP...', 'text-secondary');
    try {
      const result = await window.api.lookups.cep(fields.cep.value);
      if (!result.ok) {
        setHint(`${result.error.message} Preencha o endereço manualmente.`, 'text-warning');
        return;
      }
      const a = result.data;
      fields.street.value = a.street;
      fields.neighborhood.value = a.neighborhood;
      fields.city.value = a.city;
      fields.state.value = a.state;
      if (fields.complement.value.trim() === '') fields.complement.value = a.complement;
      setHint('Endereço preenchido pelo ViaCEP. Revise e informe o número.', 'text-success');
    } catch {
      setHint('Não foi possível consultar o CEP. Preencha o endereço manualmente.', 'text-warning');
    } finally {
      button.disabled = false;
    }
  }

  private textField(id: string, label: string, value: string, required: boolean, colClass: string, type = 'text') {
    const col = createElement('div', colClass);
    const lbl = createElement('label', 'form-label', label);
    lbl.htmlFor = id;
    const input = document.createElement('input');
    input.id = id; input.type = type; input.className = 'form-control'; input.value = value; input.required = required;
    col.append(lbl, input);
    return { col, input };
  }

  private selectField(id: string, label: string, value: string, required: boolean, colClass: string, options: [string, string][]) {
    const col = createElement('div', colClass);
    const lbl = createElement('label', 'form-label', label);
    lbl.htmlFor = id;
    const select = document.createElement('select');
    select.id = id; select.className = 'form-select'; select.required = required;
    for (const [v, t] of options) { const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = v === value; select.append(o); }
    col.append(lbl, select);
    return { col, select };
  }

  private normalizeOptional(v: string): string | null {
    const t = v.trim();
    return t === '' ? null : t;
  }

  private async handleSubmit(
    s: StudentDto | null,
    f: Record<string, { input?: HTMLInputElement; select?: HTMLSelectElement } | HTMLTextAreaElement>,
    feedback: HTMLElement,
    submit: HTMLButtonElement,
  ): Promise<void> {
    clearElement(feedback);
    const getInput = (k: string) => (f[k] as { input: HTMLInputElement }).input;
    const getSelect = (k: string) => (f[k] as { select: HTMLSelectElement }).select;
    const getText = (k: string) => f[k] as HTMLTextAreaElement;
    for (const k of ['fullName','cpf','email','birthDate','phone']) getInput(k).classList.remove('is-invalid');

    const fullName = getInput('fullName').value.trim();
    const cpf = getInput('cpf').value.replace(/\D/g, '');
    const birthDate = this.normalizeOptional(getInput('birthDate').value);
    const email = this.normalizeOptional(getInput('email').value.toLowerCase());
    const phone = this.normalizeOptional(getInput('phone').value);
    const status = getSelect('status').value as StudentStatus;
    const state = this.normalizeOptional(getInput('state').value.toUpperCase());

    if (!fullName) { getInput('fullName').classList.add('is-invalid'); showAlert(feedback, 'Informe o nome completo.', 'warning'); return; }
    if (!/^\d{11}$/.test(cpf)) { getInput('cpf').classList.add('is-invalid'); showAlert(feedback, 'Informe um CPF válido com 11 dígitos.', 'warning'); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { getInput('email').classList.add('is-invalid'); showAlert(feedback, 'Informe um e-mail válido.', 'warning'); return; }
    if (state && !/^[A-Z]{2}$/.test(state)) { getInput('state').classList.add('is-invalid'); showAlert(feedback, 'Informe a UF com 2 letras.', 'warning'); return; }

    submit.disabled = true; submit.textContent = 'Salvando...';
    try {
      const payload = {
        fullName, cpf, birthDate, email, phone, status,
        cep: this.normalizeOptional(getInput('cep').value),
        street: this.normalizeOptional(getInput('street').value),
        number: this.normalizeOptional(getInput('number').value),
        complement: this.normalizeOptional(getInput('complement').value),
        neighborhood: this.normalizeOptional(getInput('neighborhood').value),
        city: this.normalizeOptional(getInput('city').value),
        state,
        desiredCategoryId: this.normalizeOptional(getSelect('desiredCategoryId').value),
        userId: this.normalizeOptional(getSelect('userId').value),
        notes: this.normalizeOptional(getText('notes').value),
      };
      let result: ApiResult<StudentDto>;
      if (s) {
        const input: StudentUpdateInputDto = { id: s.id, ...payload };
        result = await this.service.update(input);
      } else {
        const input: StudentCreateInputDto = payload;
        result = await this.service.create(input);
      }
      if (this.destroyed) return;
      if (!result.ok) {
        const field = getFieldFromErrorDetails(result.error.details)?.replace(/\[\d+\]$/, '') ?? null;
        if (field) {
          const entry = f[field];
          if (entry instanceof HTMLElement) entry.classList.add('is-invalid');
          else if (entry?.input) entry.input.classList.add('is-invalid');
          else if (entry?.select) entry.select.classList.add('is-invalid');
        }
        showAlert(feedback, result.error.message || 'Não foi possível salvar o aluno.', 'danger');
        return;
      }
      this.closeForm();
      this.showPageFeedback(s ? 'Aluno atualizado com sucesso.' : 'Aluno criado com sucesso.', 'success');
      await this.load();
    } catch (err) {
      if (!this.destroyed) showAlert(feedback, getErrorMessage(err, 'Não foi possível salvar o aluno.'), 'danger');
    } finally {
      if (!this.destroyed) { submit.disabled = false; submit.textContent = s ? 'Salvar alterações' : 'Criar aluno'; }
    }
  }

  private async handleDelete(s: StudentDto): Promise<void> {
    const confirmed = await confirmDialog({
      title: 'Excluir aluno',
      message: `Deseja realmente excluir o aluno "${s.fullName}"? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      confirmVariant: 'danger',
    });
    if (!confirmed || this.destroyed) return;
    try {
      const result = await this.service.delete(s.id);
      if (this.destroyed) return;
      if (!result.ok) { this.showPageFeedback(result.error.message || 'Não foi possível excluir o aluno.', 'danger'); return; }
      this.showPageFeedback('Aluno excluído com sucesso.', 'success');
      if (this.state.items.length === 1 && this.state.page > 1) this.state.page -= 1;
      await this.load();
    } catch (err) {
      if (!this.destroyed) this.showPageFeedback(getErrorMessage(err, 'Não foi possível excluir o aluno.'), 'danger');
    }
  }

  private showPageFeedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (this.feedbackEl) showAlert(this.feedbackEl, message, variant);
  }
}
