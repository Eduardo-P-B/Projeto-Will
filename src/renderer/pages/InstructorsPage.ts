import type {
  CategoryDto,
  InstructorCreateInputDto,
  InstructorDto,
  InstructorListQueryDto,
  InstructorUpdateInputDto,
  Paged,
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
} from '../components/ui';
import { CategoriesService } from '../services/categoriesService';
import { InstructorsService } from '../services/instructorsService';
import { UsersService } from '../services/usersService';

interface InstructorsPageState {
  items: InstructorDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  loading: boolean;
  error: string | null;
  editing: InstructorDto | null;
}

export class InstructorsPage {
  private readonly container: HTMLElement;
  private readonly service: InstructorsService;
  private state: InstructorsPageState = {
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
    service = new InstructorsService(),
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
      createElement('h1', 'h3 mb-1', 'Instrutores'),
      createElement('p', 'text-secondary mb-0', 'Cadastre e gerencie instrutores, CNH e categorias habilitadas.'),
    );
    const newBtn = createElement('button', 'btn btn-primary', 'Novo instrutor');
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
    label.htmlFor = 'instructors-search';
    const input = document.createElement('input');
    input.id = 'instructors-search';
    input.type = 'search';
    input.className = 'form-control';
    input.placeholder = 'Nome, CPF ou CNH';
    input.value = this.state.search;
    input.addEventListener('input', debounce(() => {
      this.state.search = input.value.trim();
      this.state.page = 1;
      void this.load();
    }, 300));
    searchCol.append(label, input);
    const infoCol = createElement('div', 'col-12 col-md-6 col-lg-8 text-md-end small text-secondary');
    infoCol.id = 'instructors-count';
    toolbar.append(searchCol, infoCol);
    return toolbar;
  }

  private async load(): Promise<void> {
    this.state.loading = true;
    this.state.error = null;
    this.renderTable();
    const query: InstructorListQueryDto = { page: this.state.page, pageSize: this.state.pageSize, search: this.state.search || undefined };
    try {
      const result = await this.service.list(query);
      if (this.destroyed) return;
      if (!result.ok) {
        this.state.error = result.error.message || 'Não foi possível carregar os instrutores.';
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

  private applyPage(data: Paged<InstructorDto>): void {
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
        this.renderTable();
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

  private categoryCodes(categoryIds: readonly string[]): string {
    const codes = categoryIds
      .map((id) => this.categories.find((category) => category.id === id)?.code ?? null)
      .filter((code): code is string => code !== null);
    return codes.length > 0 ? codes.join(', ') : '—';
  }

  private renderTable(): void {
    if (!this.tableHost) return;
    clearElement(this.tableHost);
    this.updateCount();
    if (this.state.loading) { this.tableHost.append(createLoadingState('Carregando instrutores...')); return; }
    if (this.state.error) { this.tableHost.append(createErrorState(this.state.error, () => void this.load())); return; }
    if (this.state.items.length === 0) {
      this.tableHost.append(createEmptyState(this.state.search ? 'Nenhum instrutor encontrado para a busca.' : 'Nenhum instrutor cadastrado.'));
      this.tableHost.append(this.buildPagination());
      return;
    }

    const responsive = createElement('div', 'table-responsive');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['Nome', 'CPF', 'CNH', 'Categorias', 'Status', 'Ações'].forEach((h, i) => {
      const th = document.createElement('th');
      th.scope = 'col'; th.textContent = h;
      if (i === 5) th.className = 'text-end';
      hr.append(th);
    });
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const item of this.state.items) tbody.append(this.renderRow(item));
    table.append(thead, tbody);
    responsive.append(table);
    this.tableHost.append(responsive, this.buildPagination());
  }

  private renderRow(item: InstructorDto): HTMLTableRowElement {
    const tr = document.createElement('tr');
    const td = (text: string) => { const c = document.createElement('td'); c.textContent = text; return c; };
    const categoriesText = this.categoryCodes(item.categoryIds);
    tr.append(td(item.fullName), td(formatCpf(item.cpf)), td(`${item.cnhNumber} (${item.cnhCategory})`), td(categoriesText));

    const statusTd = document.createElement('td');
    const badge = createElement('span', `badge ${item.isActive ? 'text-bg-success' : 'text-bg-secondary'}`);
    badge.textContent = item.isActive ? 'Ativo' : 'Inativo';
    statusTd.append(badge);

    const actionsTd = document.createElement('td');
    actionsTd.className = 'text-end';
    const actions = createElement('div', 'btn-group btn-group-sm');
    const edit = createElement('button', 'btn btn-outline-primary', 'Editar');
    edit.type = 'button'; edit.setAttribute('aria-label', `Editar instrutor ${item.fullName}`);
    edit.addEventListener('click', () => this.openEditForm(item));
    const del = createElement('button', 'btn btn-outline-danger', 'Excluir');
    del.type = 'button'; del.setAttribute('aria-label', `Excluir instrutor ${item.fullName}`);
    del.addEventListener('click', () => void this.handleDelete(item));
    actions.append(edit, del);
    actionsTd.append(actions);
    tr.append(statusTd, actionsTd);
    return tr;
  }

  private updateCount(): void {
    const el = this.container.querySelector<HTMLElement>('#instructors-count');
    if (!el) return;
    if (this.state.loading || this.state.error) { el.textContent = ''; return; }
    const start = this.state.total === 0 ? 0 : (this.state.page - 1) * this.state.pageSize + 1;
    const end = Math.min(this.state.page * this.state.pageSize, this.state.total);
    el.textContent = `${start}-${end} de ${this.state.total} instrutor(es)`;
  }

  private buildPagination(): HTMLElement {
    const nav = createElement('nav', 'd-flex justify-content-between align-items-center mt-3 gap-2 flex-wrap');
    nav.setAttribute('aria-label', 'Paginação de instrutores');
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
  private openEditForm(item: InstructorDto): void { void this.prepareForm(item); }
  private closeForm(): void { this.state.editing = null; if (this.formWrap) clearElement(this.formWrap); }

  private async prepareForm(item: InstructorDto | null): Promise<void> {
    const ready = await this.loadLookups();
    if (!ready || this.destroyed) return;
    this.state.editing = item;
    this.renderForm(item);
  }

  private renderForm(item: InstructorDto | null): void {
    if (!this.formWrap) return;
    clearElement(this.formWrap);
    const card = createElement('section', 'card border-primary border-opacity-25 shadow-sm');
    card.setAttribute('aria-labelledby', 'instructor-form-title');
    const body = createElement('div', 'card-body');
    const title = createElement('h2', 'h5 mb-3', item ? 'Editar instrutor' : 'Novo instrutor');
    title.id = 'instructor-form-title';
    const feedback = createElement('div', 'mb-3');
    feedback.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'row g-3';

    const fullName = this.textField('instructor-name', 'Nome completo', item?.fullName ?? '', true, 'col-12 col-md-6');
    const userOptions: [string, string][] = [['', 'Selecione o usuário']];
    for (const user of this.users) {
      if (user.role !== 'instructor') continue;
      if (!user.isActive && user.id !== item?.userId) continue;
      userOptions.push([
        user.id,
        `${user.name} (${user.email})${user.isActive ? '' : ' (inativo)'}`,
      ]);
    }
    if (item && !this.users.some((user) => user.id === item.userId)) {
      userOptions.push([item.userId, 'Usuário vinculado atual (indisponível)']);
    }
    const userId = this.selectField(
      'instructor-user-id',
      'Usuário vinculado',
      item?.userId ?? '',
      true,
      'col-12 col-md-6',
      userOptions,
    );
    const cpf = this.textField('instructor-cpf', 'CPF', item?.cpf ?? '', true, 'col-12 col-md-4');
    cpf.input.placeholder = '000.000.000-00'; cpf.input.inputMode = 'numeric';
    const cnhNumber = this.textField('instructor-cnh-number', 'Número da CNH', item?.cnhNumber ?? '', true, 'col-12 col-md-4');
    const cnhCategory = this.textField('instructor-cnh-category', 'Categoria CNH', item?.cnhCategory ?? '', true, 'col-12 col-md-4');
    cnhCategory.input.placeholder = 'Ex.: AB';
    const hireDate = this.textField('instructor-hire-date', 'Data de admissão', item?.hireDate ?? '', false, 'col-12 col-md-4', 'date');
    const phone = this.textField('instructor-phone', 'Telefone', item?.phone ?? '', false, 'col-12 col-md-4', 'tel');
    const isActive = this.selectField('instructor-active', 'Status', item ? (item.isActive ? 'true' : 'false') : 'true', true, 'col-12 col-md-4', [
      ['true', 'Ativo'], ['false', 'Inativo'],
    ]);
    const categoryGroup = this.buildCategoryGroup(item);

    const actions = createElement('div', 'col-12 d-flex gap-2 justify-content-end');
    const cancel = createElement('button', 'btn btn-outline-secondary', 'Cancelar');
    cancel.type = 'button'; cancel.addEventListener('click', () => this.closeForm());
    const submit = createElement('button', 'btn btn-primary', item ? 'Salvar alterações' : 'Criar instrutor');
    submit.type = 'submit';
    actions.append(cancel, submit);

    form.append(fullName.col, userId.col, cpf.col, cnhNumber.col, cnhCategory.col, hireDate.col, phone.col, isActive.col, categoryGroup.col, actions);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.handleSubmit(
        item,
        {
          fullName,
          userId,
          cpf,
          cnhNumber,
          cnhCategory,
          hireDate,
          phone,
          isActive,
          categoryGroup: categoryGroup.fieldset,
          categoryInputs: categoryGroup.inputs,
        },
        feedback,
        submit,
      );
    });

    body.append(title, feedback, form);
    card.append(body);
    this.formWrap.append(card);
    fullName.input.focus();
  }

  private buildCategoryGroup(item: InstructorDto | null): {
    col: HTMLElement;
    fieldset: HTMLFieldSetElement;
    inputs: HTMLInputElement[];
  } {
    const col = createElement('div', 'col-12');
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'border rounded p-3';
    const legend = createElement('legend', 'form-label fs-6 mb-2', 'Categorias habilitadas');
    fieldset.append(legend);

    const inputs: HTMLInputElement[] = [];
    const available = this.categories.filter(
      (category) => category.isActive || (item?.categoryIds.includes(category.id) ?? false),
    );
    if (available.length === 0) {
      fieldset.append(
        createElement('p', 'text-secondary small mb-0', 'Nenhuma categoria ativa disponível.'),
      );
    }
    for (const category of available) {
      const wrapper = createElement('div', 'form-check');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.className = 'form-check-input';
      input.id = `instructor-category-${category.id}`;
      input.value = category.id;
      input.checked = item?.categoryIds.includes(category.id) ?? false;
      const label = createElement(
        'label',
        'form-check-label',
        `${categoryOptionLabel(category)}${category.isActive ? '' : ' (inativa)'}`,
      );
      label.htmlFor = input.id;
      wrapper.append(input, label);
      fieldset.append(wrapper);
      inputs.push(input);
    }

    col.append(fieldset);
    return { col, fieldset, inputs };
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
    item: InstructorDto | null,
    f: {
      fullName: { input: HTMLInputElement };
      userId: { select: HTMLSelectElement };
      cpf: { input: HTMLInputElement };
      cnhNumber: { input: HTMLInputElement };
      cnhCategory: { input: HTMLInputElement };
      hireDate: { input: HTMLInputElement };
      phone: { input: HTMLInputElement };
      isActive: { select: HTMLSelectElement };
      categoryGroup: HTMLFieldSetElement;
      categoryInputs: HTMLInputElement[];
    },
    feedback: HTMLElement,
    submit: HTMLButtonElement,
  ): Promise<void> {
    clearElement(feedback);
    [f.fullName.input, f.userId.select, f.cpf.input, f.cnhNumber.input, f.cnhCategory.input, f.hireDate.input, f.phone.input, f.isActive.select]
      .forEach((el) => el.classList.remove('is-invalid'));
    f.categoryGroup.classList.remove('border-danger');

    const fullName = f.fullName.input.value.trim();
    const userId = f.userId.select.value.trim();
    const cpf = f.cpf.input.value.replace(/\D/g, '');
    const cnhNumber = f.cnhNumber.input.value.trim();
    const cnhCategory = f.cnhCategory.input.value.trim().toUpperCase();
    const hireDate = this.normalizeOptional(f.hireDate.input.value);
    const phone = this.normalizeOptional(f.phone.input.value);
    const isActive = f.isActive.select.value === 'true';
    const categoryIds = f.categoryInputs.filter((input) => input.checked).map((input) => input.value);

    if (!fullName) { f.fullName.input.classList.add('is-invalid'); showAlert(feedback, 'Informe o nome completo.', 'warning'); return; }
    if (!userId) { f.userId.select.classList.add('is-invalid'); showAlert(feedback, 'Selecione o usuário vinculado.', 'warning'); return; }
    if (!/^\d{11}$/.test(cpf)) { f.cpf.input.classList.add('is-invalid'); showAlert(feedback, 'Informe um CPF válido com 11 dígitos.', 'warning'); return; }
    if (!cnhNumber) { f.cnhNumber.input.classList.add('is-invalid'); showAlert(feedback, 'Informe o número da CNH.', 'warning'); return; }
    if (!cnhCategory) { f.cnhCategory.input.classList.add('is-invalid'); showAlert(feedback, 'Informe a categoria da CNH.', 'warning'); return; }
    if (categoryIds.length === 0) {
      f.categoryGroup.classList.add('border-danger');
      showAlert(feedback, 'Selecione ao menos uma categoria habilitada.', 'warning');
      return;
    }

    const fieldMap: Record<string, HTMLElement> = {
      fullName: f.fullName.input,
      userId: f.userId.select,
      cpf: f.cpf.input,
      cnhNumber: f.cnhNumber.input,
      cnhCategory: f.cnhCategory.input,
      hireDate: f.hireDate.input,
      phone: f.phone.input,
      isActive: f.isActive.select,
      categoryIds: f.categoryGroup,
    };

    submit.disabled = true; submit.textContent = 'Salvando...';
    try {
      let result: ApiResult<InstructorDto>;
      if (item) {
        const input: InstructorUpdateInputDto = { id: item.id, userId, fullName, cpf, cnhNumber, cnhCategory, hireDate, phone, isActive, categoryIds };
        result = await this.service.update(input);
      } else {
        const input: InstructorCreateInputDto = { userId, fullName, cpf, cnhNumber, cnhCategory, hireDate, phone, isActive, categoryIds };
        result = await this.service.create(input);
      }
      if (this.destroyed) return;
      if (!result.ok) {
        const field = getFieldFromErrorDetails(result.error.details)?.replace(/\[\d+\]$/, '') ?? null;
        if (field) {
          const target = fieldMap[field];
          if (target) {
            if (target === f.categoryGroup) target.classList.add('border-danger');
            else target.classList.add('is-invalid');
          }
        }
        showAlert(feedback, result.error.message || 'Não foi possível salvar o instrutor.', 'danger');
        return;
      }
      this.closeForm();
      this.showPageFeedback(item ? 'Instrutor atualizado com sucesso.' : 'Instrutor criado com sucesso.', 'success');
      await this.load();
    } catch (err) {
      if (!this.destroyed) showAlert(feedback, getErrorMessage(err, 'Não foi possível salvar o instrutor.'), 'danger');
    } finally {
      if (!this.destroyed) { submit.disabled = false; submit.textContent = item ? 'Salvar alterações' : 'Criar instrutor'; }
    }
  }

  private async handleDelete(item: InstructorDto): Promise<void> {
    const confirmed = await confirmDialog({
      title: 'Excluir instrutor',
      message: `Deseja realmente excluir o instrutor "${item.fullName}"? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      confirmVariant: 'danger',
    });
    if (!confirmed || this.destroyed) return;
    try {
      const result = await this.service.delete(item.id);
      if (this.destroyed) return;
      if (!result.ok) { this.showPageFeedback(result.error.message || 'Não foi possível excluir o instrutor.', 'danger'); return; }
      this.showPageFeedback('Instrutor excluído com sucesso.', 'success');
      if (this.state.items.length === 1 && this.state.page > 1) this.state.page -= 1;
      await this.load();
    } catch (err) {
      if (!this.destroyed) this.showPageFeedback(getErrorMessage(err, 'Não foi possível excluir o instrutor.'), 'danger');
    }
  }

  private showPageFeedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (this.feedbackEl) showAlert(this.feedbackEl, message, variant);
  }
}
