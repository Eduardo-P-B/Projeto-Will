import type { Paged, RoleCode, UserCreateInputDto, UserDto, UserListQueryDto, UserUpdateInputDto } from '../../shared/dto';
import type { ApiResult } from '../../shared/result';
import { clearElement, createElement, showAlert } from '../components/dom';
import {
  confirmDialog,
  createEmptyState,
  createErrorState,
  createLoadingState,
  debounce,
  formatDateTimeBr,
  getErrorMessage,
  roleLabel,
} from '../components/ui';
import { UsersService } from '../services/usersService';

interface UsersPageState {
  items: UserDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  loading: boolean;
  error: string | null;
  editing: UserDto | null;
  submitting: boolean;
}

export class UsersPage {
  private readonly container: HTMLElement;
  private readonly service: UsersService;
  private state: UsersPageState = {
    items: [],
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
    search: '',
    loading: true,
    error: null,
    editing: null,
    submitting: false,
  };
  private feedbackEl: HTMLElement | null = null;
  private tableHost: HTMLElement | null = null;
  private formWrap: HTMLElement | null = null;
  // search input is managed by the toolbar DOM; no field reference needed
  private destroyed = false;

  constructor(container: HTMLElement, service = new UsersService()) {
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
      createElement('h1', 'h3 mb-1', 'Usuários'),
      createElement('p', 'text-secondary mb-0', 'Gerencie contas de acesso ao sistema. Apenas administradores podem acessar esta área.'),
    );
    const newBtn = createElement('button', 'btn btn-primary', 'Novo usuário');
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
    label.htmlFor = 'users-search';
    const input = document.createElement('input');
    input.id = 'users-search';
    input.type = 'search';
    input.className = 'form-control';
    input.placeholder = 'Nome ou e-mail';
    input.value = this.state.search;
    input.addEventListener('input', debounce(() => {
      this.state.search = input.value.trim();
      this.state.page = 1;
      void this.load();
    }, 300));
    // input kept in DOM
    searchCol.append(label, input);

    const infoCol = createElement('div', 'col-12 col-md-6 col-lg-8 text-md-end');
    infoCol.id = 'users-count';
    infoCol.className = 'col-12 col-md-6 col-lg-8 text-md-end small text-secondary';
    toolbar.append(searchCol, infoCol);
    return toolbar;
  }

  private async load(): Promise<void> {
    this.state.loading = true;
    this.state.error = null;
    this.renderTable();

    const query: UserListQueryDto = {
      page: this.state.page,
      pageSize: this.state.pageSize,
      search: this.state.search || undefined,
    };

    try {
      const result = await this.service.list(query);
      if (this.destroyed) return;
      if (!result.ok) {
        this.state.error = result.error.message || 'Não foi possível carregar os usuários.';
        this.state.items = [];
      } else {
        this.applyPage(result.data);
      }
    } catch {
      if (this.destroyed) return;
      this.state.error = 'Não foi possível conectar ao processo principal.';
      this.state.items = [];
    } finally {
      if (!this.destroyed) {
        this.state.loading = false;
        this.renderTable();
      }
    }
  }

  private applyPage(data: Paged<UserDto>): void {
    this.state.items = [...data.items];
    this.state.page = data.page;
    this.state.pageSize = data.pageSize;
    this.state.total = data.total;
    this.state.totalPages = data.totalPages || 1;
    this.state.error = null;
  }

  private renderTable(): void {
    if (!this.tableHost) return;
    clearElement(this.tableHost);
    this.updateCount();

    if (this.state.loading) {
      this.tableHost.append(createLoadingState('Carregando usuários...'));
      return;
    }
    if (this.state.error) {
      this.tableHost.append(createErrorState(this.state.error, () => void this.load()));
      return;
    }
    if (this.state.items.length === 0) {
      this.tableHost.append(createEmptyState(this.state.search ? 'Nenhum usuário encontrado para a busca.' : 'Nenhum usuário cadastrado.'));
      this.tableHost.append(this.buildPagination());
      return;
    }

    const responsive = createElement('div', 'table-responsive');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['Nome', 'E-mail', 'Perfil', 'Status', 'Último acesso', 'Ações'].forEach((h, i) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = h;
      if (i === 5) th.className = 'text-end';
      headRow.append(th);
    });
    thead.append(headRow);

    const tbody = document.createElement('tbody');
    for (const user of this.state.items) {
      tbody.append(this.renderRow(user));
    }
    table.append(thead, tbody);
    responsive.append(table);
    this.tableHost.append(responsive, this.buildPagination());
  }

  private renderRow(user: UserDto): HTMLTableRowElement {
    const tr = document.createElement('tr');

    const nameTd = document.createElement('td');
    nameTd.textContent = user.name;

    const emailTd = document.createElement('td');
    emailTd.textContent = user.email;

    const roleTd = document.createElement('td');
    roleTd.textContent = roleLabel(user.role);

    const statusTd = document.createElement('td');
    const badge = createElement('span', `badge ${user.isActive ? 'text-bg-success' : 'text-bg-secondary'}`);
    badge.textContent = user.isActive ? 'Ativo' : 'Inativo';
    statusTd.append(badge);

    const lastTd = document.createElement('td');
    lastTd.textContent = formatDateTimeBr(user.lastLoginAt);

    const actionsTd = document.createElement('td');
    actionsTd.className = 'text-end';
    const actions = createElement('div', 'btn-group btn-group-sm');
    const editBtn = createElement('button', 'btn btn-outline-primary', 'Editar');
    editBtn.type = 'button';
    editBtn.setAttribute('aria-label', `Editar usuário ${user.name}`);
    editBtn.addEventListener('click', () => this.openEditForm(user));

    const delBtn = createElement('button', 'btn btn-outline-danger', 'Excluir');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', `Excluir usuário ${user.name}`);
    delBtn.addEventListener('click', () => void this.handleDelete(user));

    actions.append(editBtn, delBtn);
    actionsTd.append(actions);

    tr.append(nameTd, emailTd, roleTd, statusTd, lastTd, actionsTd);
    return tr;
  }

  private updateCount(): void {
    const el = this.container.querySelector<HTMLElement>('#users-count');
    if (!el) return;
    if (this.state.loading || this.state.error) {
      el.textContent = '';
      return;
    }
    const start = this.state.total === 0 ? 0 : (this.state.page - 1) * this.state.pageSize + 1;
    const end = Math.min(this.state.page * this.state.pageSize, this.state.total);
    el.textContent = `${start}-${end} de ${this.state.total} usuário(s)`;
  }

  private buildPagination(): HTMLElement {
    const nav = createElement('nav', 'd-flex justify-content-between align-items-center mt-3 gap-2 flex-wrap');
    nav.setAttribute('aria-label', 'Paginação de usuários');
    const info = createElement('span', 'small text-secondary', `Página ${this.state.page} de ${this.state.totalPages}`);
    const buttons = createElement('div', 'btn-group btn-group-sm');
    const prev = createElement('button', 'btn btn-outline-secondary', 'Anterior');
    prev.type = 'button';
    prev.disabled = this.state.page <= 1 || this.state.loading;
    prev.addEventListener('click', () => { this.state.page -= 1; void this.load(); });
    const next = createElement('button', 'btn btn-outline-secondary', 'Próxima');
    next.type = 'button';
    next.disabled = this.state.page >= this.state.totalPages || this.state.loading;
    next.addEventListener('click', () => { this.state.page += 1; void this.load(); });
    buttons.append(prev, next);
    nav.append(info, buttons);
    return nav;
  }

  private openCreateForm(): void {
    this.state.editing = null;
    this.renderForm(null);
  }

  private openEditForm(user: UserDto): void {
    this.state.editing = user;
    this.renderForm(user);
  }

  private closeForm(): void {
    this.state.editing = null;
    if (this.formWrap) clearElement(this.formWrap);
  }

  private renderForm(user: UserDto | null): void {
    if (!this.formWrap) return;
    clearElement(this.formWrap);

    const card = createElement('section', 'card border-primary border-opacity-25 shadow-sm');
    card.setAttribute('aria-labelledby', 'user-form-title');
    const body = createElement('div', 'card-body');
    const title = createElement('h2', 'h5 mb-3', user ? 'Editar usuário' : 'Novo usuário');
    title.id = 'user-form-title';

    const feedback = createElement('div', 'mb-3');
    feedback.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'row g-3';

    const name = this.inputCol('user-name', 'Nome', 'text', user?.name ?? '', true, 'col-12 col-md-6');
    const email = this.inputCol('user-email', 'E-mail', 'email', user?.email ?? '', true, 'col-12 col-md-6');
    const role = this.selectCol('user-role', 'Perfil', user?.role ?? 'student', true, 'col-12 col-md-4', [
      ['admin', 'Administrador'],
      ['instructor', 'Instrutor'],
      ['student', 'Aluno'],
    ]);
    const isActive = this.selectCol('user-active', 'Status', user ? (user.isActive ? 'true' : 'false') : 'true', true, 'col-12 col-md-4', [
      ['true', 'Ativo'],
      ['false', 'Inativo'],
    ]);
    const password = this.inputCol(
      'user-password',
      user ? 'Nova senha (opcional)' : 'Senha',
      'password',
      '',
      !user,
      'col-12 col-md-4',
    );
    password.input.autocomplete = user ? 'new-password' : 'new-password';
    if (user) password.input.placeholder = 'Deixe em branco para manter';

    const actions = createElement('div', 'col-12 d-flex gap-2 justify-content-end');
    const cancel = createElement('button', 'btn btn-outline-secondary', 'Cancelar');
    cancel.type = 'button';
    cancel.addEventListener('click', () => this.closeForm());
    const submit = createElement('button', 'btn btn-primary', user ? 'Salvar alterações' : 'Criar usuário');
    submit.type = 'submit';
    actions.append(cancel, submit);

    form.append(name.col, email.col, role.col, isActive.col, password.col, actions);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.handleSubmit(user, { name, email, role, isActive, password }, feedback, submit);
    });

    body.append(title, feedback, form);
    card.append(body);
    this.formWrap.append(card);
    name.input.focus();
  }

  private inputCol(id: string, label: string, type: string, value: string, required: boolean, colClass: string) {
    const col = createElement('div', colClass);
    const lbl = createElement('label', 'form-label', label);
    lbl.htmlFor = id;
    const input = document.createElement('input');
    input.id = id;
    input.type = type;
    input.className = 'form-control';
    input.value = value;
    input.required = required;
    if (type === 'email') input.autocomplete = 'email';
    col.append(lbl, input);
    return { col, input };
  }

  private selectCol(id: string, label: string, value: string, required: boolean, colClass: string, options: [string, string][]) {
    const col = createElement('div', colClass);
    const lbl = createElement('label', 'form-label', label);
    lbl.htmlFor = id;
    const select = document.createElement('select');
    select.id = id;
    select.className = 'form-select';
    select.required = required;
    for (const [v, t] of options) {
      const opt = document.createElement('option');
      opt.value = v;
      opt.textContent = t;
      opt.selected = v === value;
      select.append(opt);
    }
    col.append(lbl, select);
    return { col, select };
  }

  private async handleSubmit(
    user: UserDto | null,
    fields: {
      name: { input: HTMLInputElement };
      email: { input: HTMLInputElement };
      role: { select: HTMLSelectElement };
      isActive: { select: HTMLSelectElement };
      password: { input: HTMLInputElement };
    },
    feedback: HTMLElement,
    submit: HTMLButtonElement,
  ): Promise<void> {
    clearElement(feedback);
    [fields.name.input, fields.email.input, fields.password.input, fields.role.select].forEach((el) => el.classList.remove('is-invalid'));

    const name = fields.name.input.value.trim();
    const email = fields.email.input.value.trim().toLowerCase();
    const role = fields.role.select.value as RoleCode;
    const isActive = fields.isActive.select.value === 'true';
    const password = fields.password.input.value;

    if (!name) { fields.name.input.classList.add('is-invalid'); showAlert(feedback, 'Informe o nome.', 'warning'); return; }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { fields.email.input.classList.add('is-invalid'); showAlert(feedback, 'Informe um e-mail válido.', 'warning'); return; }
    if (!user && !password) { fields.password.input.classList.add('is-invalid'); showAlert(feedback, 'Informe a senha para o novo usuário.', 'warning'); return; }
    if (password && password.length < 8) { fields.password.input.classList.add('is-invalid'); showAlert(feedback, 'A senha deve ter pelo menos 8 caracteres.', 'warning'); return; }
    if (!['admin', 'instructor', 'student'].includes(role)) { showAlert(feedback, 'Perfil inválido.', 'warning'); return; }

    submit.disabled = true;
    submit.textContent = 'Salvando...';
    try {
      let result: ApiResult<UserDto>;
      if (user) {
        const input: UserUpdateInputDto = { id: user.id, name, email, role, isActive, ...(password ? { password } : {}) };
        result = await this.service.update(input);
      } else {
        const input: UserCreateInputDto = { name, email, role, isActive, password };
        result = await this.service.create(input);
      }

      if (this.destroyed) return;
      if (!result.ok) {
        showAlert(feedback, result.error.message || 'Não foi possível salvar o usuário.', 'danger');
        return;
      }

      this.closeForm();
      this.showPageFeedback(user ? 'Usuário atualizado com sucesso.' : 'Usuário criado com sucesso.', 'success');
      await this.load();
    } catch (err) {
      if (!this.destroyed) showAlert(feedback, getErrorMessage(err, 'Não foi possível salvar o usuário.'), 'danger');
    } finally {
      if (!this.destroyed) {
        submit.disabled = false;
        submit.textContent = user ? 'Salvar alterações' : 'Criar usuário';
      }
    }
  }

  private async handleDelete(user: UserDto): Promise<void> {
    const confirmed = await confirmDialog({
      title: 'Excluir usuário',
      message: `Deseja realmente excluir o usuário "${user.name}"? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      confirmVariant: 'danger',
    });
    if (!confirmed || this.destroyed) return;

    try {
      const result = await this.service.delete(user.id);
      if (this.destroyed) return;
      if (!result.ok) {
        this.showPageFeedback(result.error.message || 'Não foi possível excluir o usuário.', 'danger');
        return;
      }
      this.showPageFeedback('Usuário excluído com sucesso.', 'success');
      if (this.state.items.length === 1 && this.state.page > 1) this.state.page -= 1;
      await this.load();
    } catch (err) {
      if (!this.destroyed) this.showPageFeedback(getErrorMessage(err, 'Não foi possível excluir o usuário.'), 'danger');
    }
  }

  private showPageFeedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (this.feedbackEl) showAlert(this.feedbackEl, message, variant);
  }
}
