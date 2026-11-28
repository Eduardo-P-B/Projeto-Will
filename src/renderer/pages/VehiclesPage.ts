import type {
  CategoryDto,
  Paged,
  VehicleCreateInputDto,
  VehicleDto,
  VehicleListQueryDto,
  VehicleStatusDto,
  VehicleUpdateInputDto,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';
import { clearElement, createElement, showAlert } from '../components/dom';
import {
  categoryOptionLabel,
  confirmDialog,
  createEmptyState,
  createErrorState,
  createLoadingState,
  debounce,
  getErrorMessage,
  getFieldFromErrorDetails,
  vehicleStatusBadgeClass,
  vehicleStatusLabel,
} from '../components/ui';
import { CategoriesService } from '../services/categoriesService';
import { VehiclesService } from '../services/vehiclesService';

interface VehiclesPageState {
  items: VehicleDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  search: string;
  loading: boolean;
  error: string | null;
  editing: VehicleDto | null;
}

export class VehiclesPage {
  private readonly container: HTMLElement;
  private readonly service: VehiclesService;
  private state: VehiclesPageState = {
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
  private categoriesLoaded = false;
  private categoriesPromise: Promise<boolean> | null = null;
  private destroyed = false;

  constructor(
    container: HTMLElement,
    service = new VehiclesService(),
    private readonly categoryService = new CategoriesService(),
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
      createElement('h1', 'h3 mb-1', 'Veículos'),
      createElement('p', 'text-secondary mb-0', 'Cadastre e gerencie veículos, categorias e disponibilidade.'),
    );
    const newBtn = createElement('button', 'btn btn-primary', 'Novo veículo');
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
    void this.loadCategories();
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
    label.htmlFor = 'vehicles-search';
    const input = document.createElement('input');
    input.id = 'vehicles-search';
    input.type = 'search';
    input.className = 'form-control';
    input.placeholder = 'Placa, marca ou modelo';
    input.value = this.state.search;
    input.addEventListener('input', debounce(() => {
      this.state.search = input.value.trim();
      this.state.page = 1;
      void this.load();
    }, 300));
    searchCol.append(label, input);
    const infoCol = createElement('div', 'col-12 col-md-6 col-lg-8 text-md-end small text-secondary');
    infoCol.id = 'vehicles-count';
    toolbar.append(searchCol, infoCol);
    return toolbar;
  }

  private async load(): Promise<void> {
    this.state.loading = true;
    this.state.error = null;
    this.renderTable();
    const query: VehicleListQueryDto = { page: this.state.page, pageSize: this.state.pageSize, search: this.state.search || undefined };
    try {
      const result = await this.service.list(query);
      if (this.destroyed) return;
      if (!result.ok) {
        this.state.error = result.error.message || 'Não foi possível carregar os veículos.';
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

  private applyPage(data: Paged<VehicleDto>): void {
    this.state.items = [...data.items];
    this.state.page = data.page;
    this.state.pageSize = data.pageSize;
    this.state.total = data.total;
    this.state.totalPages = data.totalPages || 1;
    this.state.error = null;
  }

  private async loadCategories(force = false): Promise<boolean> {
    if (this.categoriesLoaded && !force) return true;
    if (this.categoriesPromise) return this.categoriesPromise;

    const promise = (async () => {
      try {
        const result = await this.categoryService.list();
        if (this.destroyed) return false;
        if (!result.ok) {
          this.showPageFeedback(
            result.error.message || 'Não foi possível carregar as categorias.',
            'danger',
          );
          return false;
        }
        this.categories = [...result.data];
        this.categoriesLoaded = true;
        this.renderTable();
        return true;
      } catch {
        if (!this.destroyed) {
          this.showPageFeedback('Não foi possível carregar as categorias.', 'danger');
        }
        return false;
      } finally {
        this.categoriesPromise = null;
      }
    })();

    this.categoriesPromise = promise;
    return promise;
  }

  private categoryLabel(categoryId: string): string {
    const category = this.categories.find((item) => item.id === categoryId);
    return category ? categoryOptionLabel(category) : '—';
  }

  private renderTable(): void {
    if (!this.tableHost) return;
    clearElement(this.tableHost);
    this.updateCount();
    if (this.state.loading) { this.tableHost.append(createLoadingState('Carregando veículos...')); return; }
    if (this.state.error) { this.tableHost.append(createErrorState(this.state.error, () => void this.load())); return; }
    if (this.state.items.length === 0) {
      this.tableHost.append(createEmptyState(this.state.search ? 'Nenhum veículo encontrado para a busca.' : 'Nenhum veículo cadastrado.'));
      this.tableHost.append(this.buildPagination());
      return;
    }

    const responsive = createElement('div', 'table-responsive');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['Placa', 'Veículo', 'Ano', 'Categoria', 'Status', 'Ações'].forEach((h, i) => {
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

  private renderRow(item: VehicleDto): HTMLTableRowElement {
    const tr = document.createElement('tr');
    const td = (text: string) => { const c = document.createElement('td'); c.textContent = text; return c; };
    tr.append(
      td(item.plate),
      td(`${item.brand} ${item.model}${item.color ? ` (${item.color})` : ''}`),
      td(String(item.modelYear)),
      td(this.categoryLabel(item.categoryId)),
    );

    const statusTd = document.createElement('td');
    const badge = createElement('span', `badge ${vehicleStatusBadgeClass(item.status)}`, vehicleStatusLabel(item.status));
    statusTd.append(badge);

    const actionsTd = document.createElement('td');
    actionsTd.className = 'text-end';
    const actions = createElement('div', 'btn-group btn-group-sm');
    const edit = createElement('button', 'btn btn-outline-primary', 'Editar');
    edit.type = 'button'; edit.setAttribute('aria-label', `Editar veículo ${item.plate}`);
    edit.addEventListener('click', () => this.openEditForm(item));
    const del = createElement('button', 'btn btn-outline-danger', 'Excluir');
    del.type = 'button'; del.setAttribute('aria-label', `Excluir veículo ${item.plate}`);
    del.addEventListener('click', () => void this.handleDelete(item));
    actions.append(edit, del);
    actionsTd.append(actions);
    tr.append(statusTd, actionsTd);
    return tr;
  }

  private updateCount(): void {
    const el = this.container.querySelector<HTMLElement>('#vehicles-count');
    if (!el) return;
    if (this.state.loading || this.state.error) { el.textContent = ''; return; }
    const start = this.state.total === 0 ? 0 : (this.state.page - 1) * this.state.pageSize + 1;
    const end = Math.min(this.state.page * this.state.pageSize, this.state.total);
    el.textContent = `${start}-${end} de ${this.state.total} veículo(s)`;
  }

  private buildPagination(): HTMLElement {
    const nav = createElement('nav', 'd-flex justify-content-between align-items-center mt-3 gap-2 flex-wrap');
    nav.setAttribute('aria-label', 'Paginação de veículos');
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
  private openEditForm(item: VehicleDto): void { void this.prepareForm(item); }
  private closeForm(): void { this.state.editing = null; if (this.formWrap) clearElement(this.formWrap); }

  private async prepareForm(item: VehicleDto | null): Promise<void> {
    const ready = await this.loadCategories();
    if (!ready || this.destroyed) return;
    this.state.editing = item;
    this.renderForm(item);
  }

  private renderForm(item: VehicleDto | null): void {
    if (!this.formWrap) return;
    clearElement(this.formWrap);
    const card = createElement('section', 'card border-primary border-opacity-25 shadow-sm');
    card.setAttribute('aria-labelledby', 'vehicle-form-title');
    const body = createElement('div', 'card-body');
    const title = createElement('h2', 'h5 mb-3', item ? 'Editar veículo' : 'Novo veículo');
    title.id = 'vehicle-form-title';
    const feedback = createElement('div', 'mb-3');
    feedback.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'row g-3';

    const plate = this.textField('vehicle-plate', 'Placa', item?.plate ?? '', true, 'col-12 col-md-3');
    plate.input.placeholder = 'ABC1D23';
    const brand = this.textField('vehicle-brand', 'Marca', item?.brand ?? '', true, 'col-12 col-md-3');
    const model = this.textField('vehicle-model', 'Modelo', item?.model ?? '', true, 'col-12 col-md-3');
    const modelYear = this.textField('vehicle-year', 'Ano do modelo', item ? String(item.modelYear) : '', true, 'col-12 col-md-3', 'number');
    modelYear.input.min = '1900'; modelYear.input.max = '2100';
    const categoryOptions: [string, string][] = [['', 'Selecione a categoria']];
    for (const category of this.categories) {
      if (!category.isActive && category.id !== item?.categoryId) continue;
      categoryOptions.push([
        category.id,
        `${categoryOptionLabel(category)}${category.isActive ? '' : ' (inativa)'}`,
      ]);
    }
    const categoryId = this.selectField(
      'vehicle-category-id',
      'Categoria',
      item?.categoryId ?? '',
      true,
      'col-12 col-md-4',
      categoryOptions,
    );
    const color = this.textField('vehicle-color', 'Cor', item?.color ?? '', false, 'col-12 col-md-4');
    const status = this.selectField('vehicle-status', 'Status', item?.status ?? 'available', true, 'col-12 col-md-4', [
      ['available', 'Disponível'],
      ['maintenance', 'Em manutenção'],
      ['inactive', 'Inativo'],
    ]);
    const fipeCode = this.textField('vehicle-fipe-code', 'Código FIPE', item?.fipeCode ?? '', false, 'col-12 col-md-6');
    const fipeValue = this.textField('vehicle-fipe-value', 'Valor FIPE', item?.fipeValue ?? '', false, 'col-12 col-md-6');
    fipeValue.input.placeholder = 'Ex.: 45000.00';
    const fipeHint = createElement('div', 'form-text');
    fipeHint.setAttribute('aria-live', 'polite');
    const fipeBtn = createElement('button', 'btn btn-outline-secondary btn-sm mt-2', 'Consultar valor FIPE');
    fipeBtn.type = 'button';
    fipeBtn.addEventListener('click', () => {
      void this.fillFipe({ code: fipeCode.input, value: fipeValue.input, year: modelYear.input, brand: brand.input, model: model.input }, fipeHint, fipeBtn);
    });
    fipeCode.col.append(fipeBtn, fipeHint);

    const actions = createElement('div', 'col-12 d-flex gap-2 justify-content-end');
    const cancel = createElement('button', 'btn btn-outline-secondary', 'Cancelar');
    cancel.type = 'button'; cancel.addEventListener('click', () => this.closeForm());
    const submit = createElement('button', 'btn btn-primary', item ? 'Salvar alterações' : 'Criar veículo');
    submit.type = 'submit';
    actions.append(cancel, submit);

    form.append(plate.col, brand.col, model.col, modelYear.col, categoryId.col, color.col, status.col, fipeCode.col, fipeValue.col, actions);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.handleSubmit(item, { plate, brand, model, modelYear, categoryId, color, status, fipeCode, fipeValue }, feedback, submit);
    });

    body.append(title, feedback, form);
    card.append(body);
    this.formWrap.append(card);
    plate.input.focus();
  }

  /** Consulta o valor de referência FIPE (BrasilAPI, via main). Falha mantém o valor editável. */
  private async fillFipe(
    fields: Record<'code' | 'value' | 'year' | 'brand' | 'model', HTMLInputElement>,
    hint: HTMLElement,
    button: HTMLButtonElement,
  ): Promise<void> {
    const setHint = (text: string, cls: string): void => { hint.textContent = text; hint.className = `form-text ${cls}`; };
    const code = fields.code.value.trim();
    if (!/^[0-9]{6}-[0-9]$/.test(code)) {
      fields.code.classList.add('is-invalid');
      setHint('Informe o código FIPE no formato 000000-0.', 'text-danger');
      return;
    }
    fields.code.classList.remove('is-invalid');
    const year = Number(fields.year.value);
    button.disabled = true;
    setHint('Consultando FIPE...', 'text-secondary');
    try {
      const result = await window.api.lookups.fipe({ fipeCode: code, ...(Number.isInteger(year) && year >= 1900 ? { modelYear: year } : {}) });
      if (!result.ok) {
        setHint(`${result.error.message} Informe o valor manualmente.`, 'text-warning');
        return;
      }
      const q = result.data;
      fields.value.value = q.value;
      if (fields.brand.value.trim() === '') fields.brand.value = q.brand;
      if (fields.model.value.trim() === '') fields.model.value = q.model;
      setHint(`${q.brand} ${q.model} ${q.modelYear} — referência ${q.referenceMonth}.`, 'text-success');
    } catch {
      setHint('Não foi possível consultar a FIPE. Informe o valor manualmente.', 'text-warning');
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
    item: VehicleDto | null,
    f: {
      plate: { input: HTMLInputElement };
      brand: { input: HTMLInputElement };
      model: { input: HTMLInputElement };
      modelYear: { input: HTMLInputElement };
      categoryId: { select: HTMLSelectElement };
      color: { input: HTMLInputElement };
      status: { select: HTMLSelectElement };
      fipeCode: { input: HTMLInputElement };
      fipeValue: { input: HTMLInputElement };
    },
    feedback: HTMLElement,
    submit: HTMLButtonElement,
  ): Promise<void> {
    clearElement(feedback);
    Object.values(f).forEach((field) => {
      const el = 'input' in field ? field.input : field.select;
      el.classList.remove('is-invalid');
    });

    const plate = f.plate.input.value.trim().toUpperCase();
    const brand = f.brand.input.value.trim();
    const model = f.model.input.value.trim();
    const modelYearRaw = f.modelYear.input.value.trim();
    const modelYear = Number(modelYearRaw);
    const categoryId = f.categoryId.select.value.trim();
    const color = this.normalizeOptional(f.color.input.value);
    const status = f.status.select.value as VehicleStatusDto;
    const fipeCode = this.normalizeOptional(f.fipeCode.input.value);
    const fipeValue = this.normalizeOptional(f.fipeValue.input.value);

    if (!plate) { f.plate.input.classList.add('is-invalid'); showAlert(feedback, 'Informe a placa.', 'warning'); return; }
    if (!brand) { f.brand.input.classList.add('is-invalid'); showAlert(feedback, 'Informe a marca.', 'warning'); return; }
    if (!model) { f.model.input.classList.add('is-invalid'); showAlert(feedback, 'Informe o modelo.', 'warning'); return; }
    if (!modelYearRaw || !Number.isInteger(modelYear) || modelYear < 1900 || modelYear > 2100) {
      f.modelYear.input.classList.add('is-invalid'); showAlert(feedback, 'Informe um ano de modelo válido.', 'warning'); return;
    }
    if (!categoryId) { f.categoryId.select.classList.add('is-invalid'); showAlert(feedback, 'Selecione a categoria.', 'warning'); return; }
    if (!['available', 'maintenance', 'inactive'].includes(status)) { showAlert(feedback, 'Status inválido.', 'warning'); return; }

    submit.disabled = true; submit.textContent = 'Salvando...';
    try {
      const payload = { categoryId, plate, brand, model, modelYear, color, status, fipeCode, fipeValue };
      let result: ApiResult<VehicleDto>;
      if (item) {
        const input: VehicleUpdateInputDto = { id: item.id, ...payload };
        result = await this.service.update(input);
      } else {
        const input: VehicleCreateInputDto = payload;
        result = await this.service.create(input);
      }
      if (this.destroyed) return;
      if (!result.ok) {
        const field = getFieldFromErrorDetails(result.error.details)?.replace(/\[\d+\]$/, '') ?? null;
        const fieldMap: Record<string, HTMLElement> = {
          plate: f.plate.input,
          brand: f.brand.input,
          model: f.model.input,
          modelYear: f.modelYear.input,
          categoryId: f.categoryId.select,
          color: f.color.input,
          status: f.status.select,
          fipeCode: f.fipeCode.input,
          fipeValue: f.fipeValue.input,
        };
        if (field) fieldMap[field]?.classList.add('is-invalid');
        showAlert(feedback, result.error.message || 'Não foi possível salvar o veículo.', 'danger');
        return;
      }
      this.closeForm();
      this.showPageFeedback(item ? 'Veículo atualizado com sucesso.' : 'Veículo criado com sucesso.', 'success');
      await this.load();
    } catch (err) {
      if (!this.destroyed) showAlert(feedback, getErrorMessage(err, 'Não foi possível salvar o veículo.'), 'danger');
    } finally {
      if (!this.destroyed) { submit.disabled = false; submit.textContent = item ? 'Salvar alterações' : 'Criar veículo'; }
    }
  }

  private async handleDelete(item: VehicleDto): Promise<void> {
    const confirmed = await confirmDialog({
      title: 'Excluir veículo',
      message: `Deseja realmente excluir o veículo "${item.plate}"? Esta ação não pode ser desfeita.`,
      confirmLabel: 'Excluir',
      confirmVariant: 'danger',
    });
    if (!confirmed || this.destroyed) return;
    try {
      const result = await this.service.delete(item.id);
      if (this.destroyed) return;
      if (!result.ok) { this.showPageFeedback(result.error.message || 'Não foi possível excluir o veículo.', 'danger'); return; }
      this.showPageFeedback('Veículo excluído com sucesso.', 'success');
      if (this.state.items.length === 1 && this.state.page > 1) this.state.page -= 1;
      await this.load();
    } catch (err) {
      if (!this.destroyed) this.showPageFeedback(getErrorMessage(err, 'Não foi possível excluir o veículo.'), 'danger');
    }
  }

  private showPageFeedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (this.feedbackEl) showAlert(this.feedbackEl, message, variant);
  }
}
