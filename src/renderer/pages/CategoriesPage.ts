import type { CategoryDto } from '../../shared/dto';
import type { ApiResult } from '../../shared/result';
import { clearElement, createElement, showAlert } from '../components/dom';
import {
  confirmDialog,
  createEmptyState,
  createErrorState,
  createLoadingState,
  debounce,
  getErrorMessage,
  getFieldFromErrorDetails,
} from '../components/ui';
import { CategoriesService } from '../services/categoriesService';

const CATEGORY_CODES: readonly string[] = ['A', 'B', 'C', 'D', 'E', 'AB', 'ACC'];

interface CategoriesPageState {
  items: CategoryDto[];
  search: string;
  loading: boolean;
  error: string | null;
  editing: CategoryDto | null;
}

export class CategoriesPage {
  private readonly container: HTMLElement;
  private readonly service: CategoriesService;
  private state: CategoriesPageState = {
    items: [],
    search: '',
    loading: true,
    error: null,
    editing: null,
  };
  private feedbackEl: HTMLElement | null = null;
  private tableHost: HTMLElement | null = null;
  private formWrap: HTMLElement | null = null;
  private destroyed = false;

  constructor(container: HTMLElement, service = new CategoriesService()) {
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
      createElement('h1', 'h3 mb-1', 'Categorias'),
      createElement(
        'p',
        'text-secondary mb-0',
        'Gerencie as categorias de habilitação usadas por alunos, instrutores e veículos.',
      ),
    );
    const newBtn = createElement('button', 'btn btn-primary', 'Nova categoria');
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
    label.htmlFor = 'categories-search';
    const input = document.createElement('input');
    input.id = 'categories-search';
    input.type = 'search';
    input.className = 'form-control';
    input.placeholder = 'Código, nome ou descrição';
    input.value = this.state.search;
    input.addEventListener('input', debounce(() => {
      this.state.search = input.value.trim();
      this.renderTable();
    }, 200));
    searchCol.append(label, input);
    const infoCol = createElement('div', 'col-12 col-md-6 col-lg-8 text-md-end small text-secondary');
    infoCol.id = 'categories-count';
    toolbar.append(searchCol, infoCol);
    return toolbar;
  }

  private async load(): Promise<void> {
    this.state.loading = true;
    this.state.error = null;
    this.renderTable();
    try {
      const result = await this.service.list();
      if (this.destroyed) return;
      if (!result.ok) {
        this.state.error = result.error.message || 'Não foi possível carregar as categorias.';
        this.state.items = [];
      } else {
        this.state.items = [...result.data];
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

  private visibleItems(): CategoryDto[] {
    const term = this.state.search.toLowerCase();
    if (!term) return this.state.items;
    return this.state.items.filter((item) =>
      item.code.toLowerCase().includes(term) ||
      item.name.toLowerCase().includes(term) ||
      (item.description ?? '').toLowerCase().includes(term),
    );
  }

  private renderTable(): void {
    if (!this.tableHost) return;
    clearElement(this.tableHost);
    this.updateCount();

    if (this.state.loading) {
      this.tableHost.append(createLoadingState('Carregando categorias...'));
      return;
    }
    if (this.state.error) {
      this.tableHost.append(createErrorState(this.state.error, () => void this.load()));
      return;
    }

    const items = this.visibleItems();
    if (items.length === 0) {
      this.tableHost.append(
        createEmptyState(
          this.state.search
            ? 'Nenhuma categoria encontrada para a busca.'
            : 'Nenhuma categoria cadastrada.',
        ),
      );
      return;
    }

    const responsive = createElement('div', 'table-responsive');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['Código', 'Nome', 'Descrição', 'Ativa', 'Ações'].forEach((h, i) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = h;
      if (i === 4) th.className = 'text-end';
      hr.append(th);
    });
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const item of items) tbody.append(this.renderRow(item));
    table.append(thead, tbody);
    responsive.append(table);
    this.tableHost.append(responsive);
  }

  private renderRow(item: CategoryDto): HTMLTableRowElement {
    const tr = document.createElement('tr');
    const td = (text: string) => {
      const cell = document.createElement('td');
      cell.textContent = text;
      return cell;
    };
    tr.append(td(item.code), td(item.name), td(item.description ?? '—'));

    const activeTd = document.createElement('td');
    const badge = createElement(
      'span',
      `badge ${item.isActive ? 'text-bg-success' : 'text-bg-secondary'}`,
      item.isActive ? 'Ativa' : 'Inativa',
    );
    activeTd.append(badge);

    const actionsTd = document.createElement('td');
    actionsTd.className = 'text-end';
    const actions = createElement('div', 'btn-group btn-group-sm');
    const edit = createElement('button', 'btn btn-outline-primary', 'Editar');
    edit.type = 'button';
    edit.setAttribute('aria-label', `Editar categoria ${item.code}`);
    edit.addEventListener('click', () => this.openEditForm(item));
    actions.append(edit);
    if (item.isActive) {
      const deactivate = createElement('button', 'btn btn-outline-danger', 'Desativar');
      deactivate.type = 'button';
      deactivate.setAttribute('aria-label', `Desativar categoria ${item.code}`);
      deactivate.addEventListener('click', () => void this.handleDeactivate(item));
      actions.append(deactivate);
    }
    actionsTd.append(actions);

    tr.append(activeTd, actionsTd);
    return tr;
  }

  private updateCount(): void {
    const el = this.container.querySelector<HTMLElement>('#categories-count');
    if (!el) return;
    if (this.state.loading || this.state.error) {
      el.textContent = '';
      return;
    }
    const visible = this.visibleItems().length;
    el.textContent = `${visible} de ${this.state.items.length} categoria(s)`;
  }

  private openCreateForm(): void {
    this.state.editing = null;
    this.renderForm(null);
  }

  private openEditForm(item: CategoryDto): void {
    this.state.editing = item;
    this.renderForm(item);
  }

  private closeForm(): void {
    this.state.editing = null;
    if (this.formWrap) clearElement(this.formWrap);
  }

  private renderForm(item: CategoryDto | null): void {
    if (!this.formWrap) return;
    clearElement(this.formWrap);

    const card = createElement('section', 'card border-primary border-opacity-25 shadow-sm');
    card.setAttribute('aria-labelledby', 'category-form-title');
    const body = createElement('div', 'card-body');
    const title = createElement('h2', 'h5 mb-3', item ? 'Editar categoria' : 'Nova categoria');
    title.id = 'category-form-title';

    const feedback = createElement('div', 'mb-3');
    feedback.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'row g-3';

    let codeControl: HTMLSelectElement | HTMLInputElement;
    if (item) {
      const codeCol = createElement('div', 'col-12 col-md-4');
      const codeLabel = createElement('label', 'form-label', 'Código');
      codeLabel.htmlFor = 'category-code';
      const codeInput = document.createElement('input');
      codeInput.id = 'category-code';
      codeInput.className = 'form-control';
      codeInput.value = item.code;
      codeInput.readOnly = true;
      codeInput.setAttribute('aria-describedby', 'category-code-hint');
      const hint = createElement('div', 'form-text', 'O código não pode ser alterado.');
      hint.id = 'category-code-hint';
      codeCol.append(codeLabel, codeInput, hint);
      codeControl = codeInput;
      form.append(codeCol);
    } else {
      const codeCol = createElement('div', 'col-12 col-md-4');
      const codeLabel = createElement('label', 'form-label', 'Código');
      codeLabel.htmlFor = 'category-code';
      const codeSelect = document.createElement('select');
      codeSelect.id = 'category-code';
      codeSelect.className = 'form-select';
      codeSelect.required = true;
      const placeholder = document.createElement('option');
      placeholder.value = '';
      placeholder.textContent = 'Selecione o código';
      codeSelect.append(placeholder);
      for (const code of CATEGORY_CODES) {
        const option = document.createElement('option');
        option.value = code;
        option.textContent = code;
        codeSelect.append(option);
      }
      codeCol.append(codeLabel, codeSelect);
      codeControl = codeSelect;
      form.append(codeCol);
    }

    const nameCol = createElement('div', 'col-12 col-md-8');
    const nameLabel = createElement('label', 'form-label', 'Nome');
    nameLabel.htmlFor = 'category-name';
    const nameInput = document.createElement('input');
    nameInput.id = 'category-name';
    nameInput.type = 'text';
    nameInput.className = 'form-control';
    nameInput.value = item?.name ?? '';
    nameInput.required = true;
    nameInput.maxLength = 80;
    nameCol.append(nameLabel, nameInput);

    const descriptionCol = createElement('div', 'col-12');
    const descriptionLabel = createElement('label', 'form-label', 'Descrição');
    descriptionLabel.htmlFor = 'category-description';
    const descriptionInput = document.createElement('textarea');
    descriptionInput.id = 'category-description';
    descriptionInput.className = 'form-control';
    descriptionInput.rows = 2;
    descriptionInput.maxLength = 255;
    descriptionInput.value = item?.description ?? '';
    descriptionCol.append(descriptionLabel, descriptionInput);

    form.append(nameCol, descriptionCol);

    let activeSelect: HTMLSelectElement | null = null;
    if (item) {
      const activeCol = createElement('div', 'col-12 col-md-4');
      const activeLabel = createElement('label', 'form-label', 'Situação');
      activeLabel.htmlFor = 'category-active';
      activeSelect = document.createElement('select');
      activeSelect.id = 'category-active';
      activeSelect.className = 'form-select';
      for (const [value, text] of [['true', 'Ativa'], ['false', 'Inativa']] as const) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = text;
        option.selected = value === (item.isActive ? 'true' : 'false');
        activeSelect.append(option);
      }
      activeCol.append(activeLabel, activeSelect);
      form.append(activeCol);
    }

    const actions = createElement('div', 'col-12 d-flex gap-2 justify-content-end');
    const cancel = createElement('button', 'btn btn-outline-secondary', 'Cancelar');
    cancel.type = 'button';
    cancel.addEventListener('click', () => this.closeForm());
    const submit = createElement('button', 'btn btn-primary', item ? 'Salvar alterações' : 'Criar categoria');
    submit.type = 'submit';
    actions.append(cancel, submit);

    form.append(actions);

    const fieldMap: Record<string, HTMLElement> = {
      code: codeControl,
      name: nameInput,
      description: descriptionInput,
    };
    if (activeSelect) fieldMap.isActive = activeSelect;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.handleSubmit(
        item,
        { code: codeControl, name: nameInput, description: descriptionInput, active: activeSelect },
        fieldMap,
        feedback,
        submit,
      );
    });

    body.append(title, feedback, form);
    card.append(body);
    this.formWrap.append(card);
    codeControl.focus();
  }

  private normalizeOptional(value: string): string | null {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  private async handleSubmit(
    item: CategoryDto | null,
    fields: {
      code: HTMLSelectElement | HTMLInputElement;
      name: HTMLInputElement;
      description: HTMLTextAreaElement;
      active: HTMLSelectElement | null;
    },
    fieldMap: Record<string, HTMLElement>,
    feedback: HTMLElement,
    submit: HTMLButtonElement,
  ): Promise<void> {
    clearElement(feedback);
    for (const element of Object.values(fieldMap)) {
      element.classList.remove('is-invalid');
    }

    const code = fields.code.value.trim().toUpperCase();
    const name = fields.name.value.trim();
    const description = this.normalizeOptional(fields.description.value);
    const isActive = fields.active ? fields.active.value === 'true' : true;

    if (!CATEGORY_CODES.includes(code)) {
      fields.code.classList.add('is-invalid');
      showAlert(feedback, 'Selecione um código de categoria válido.', 'warning');
      return;
    }
    if (!name) {
      fields.name.classList.add('is-invalid');
      showAlert(feedback, 'Informe o nome da categoria.', 'warning');
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Salvando...';
    try {
      let result: ApiResult<CategoryDto>;
      if (item) {
        result = await this.service.update({ id: item.id, name, description, isActive });
      } else {
        result = await this.service.create({ code, name, description });
      }
      if (this.destroyed) return;
      if (!result.ok) {
        const field = getFieldFromErrorDetails(result.error.details);
        if (field) fieldMap[field]?.classList.add('is-invalid');
        showAlert(feedback, result.error.message || 'Não foi possível salvar a categoria.', 'danger');
        return;
      }
      this.closeForm();
      this.showPageFeedback(
        item ? 'Categoria atualizada com sucesso.' : 'Categoria criada com sucesso.',
        'success',
      );
      await this.load();
    } catch (err) {
      if (!this.destroyed) {
        showAlert(feedback, getErrorMessage(err, 'Não foi possível salvar a categoria.'), 'danger');
      }
    } finally {
      if (!this.destroyed) {
        submit.disabled = false;
        submit.textContent = item ? 'Salvar alterações' : 'Criar categoria';
      }
    }
  }

  private async handleDeactivate(item: CategoryDto): Promise<void> {
    const confirmed = await confirmDialog({
      title: 'Desativar categoria',
      message: `Deseja desativar a categoria "${item.code} — ${item.name}"? Ela deixa de aparecer nas listas de seleção, mas o histórico é preservado.`,
      confirmLabel: 'Desativar',
      confirmVariant: 'danger',
    });
    if (!confirmed || this.destroyed) return;

    try {
      const result = await this.service.delete(item.id);
      if (this.destroyed) return;
      if (!result.ok) {
        this.showPageFeedback(result.error.message || 'Não foi possível desativar a categoria.', 'danger');
        return;
      }
      this.showPageFeedback('Categoria desativada com sucesso.', 'success');
      await this.load();
    } catch (err) {
      if (!this.destroyed) {
        this.showPageFeedback(getErrorMessage(err, 'Não foi possível desativar a categoria.'), 'danger');
      }
    }
  }

  private showPageFeedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (this.feedbackEl) showAlert(this.feedbackEl, message, variant);
  }
}
