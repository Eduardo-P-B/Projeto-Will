import type {
  MaintenanceDto,
  MaintenanceStatusDto,
  MaintenanceTypeDto,
  VehicleDto,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';
import { clearElement, createElement, showAlert } from '../components/dom';
import {
  collectPaged,
  confirmDialog,
  createEmptyState,
  createErrorState,
  createLoadingState,
  formatDateTimeBr,
  formatMoney,
  fromDatetimeLocalValue,
  getErrorMessage,
  getFieldFromErrorDetails,
  maintenanceStatusBadgeClass,
  maintenanceStatusLabel,
  maintenanceTypeLabel,
  parseMoneyInput,
  toDatetimeLocalValue,
} from '../components/ui';
import { MaintenancesService } from '../services/maintenancesService';
import { VehiclesService } from '../services/vehiclesService';

const TYPE_OPTIONS: ReadonlyArray<readonly [MaintenanceTypeDto, string]> = [
  ['preventive', 'Preventiva'],
  ['corrective', 'Corretiva'],
  ['inspection', 'Inspeção'],
];

const STATUS_OPTIONS: ReadonlyArray<readonly [MaintenanceStatusDto, string]> = [
  ['scheduled', 'Agendada'],
  ['in_progress', 'Em andamento'],
  ['completed', 'Concluída'],
  ['cancelled', 'Cancelada'],
];

const TYPE_VALUES: readonly MaintenanceTypeDto[] = ['preventive', 'corrective', 'inspection'];

interface MaintenancesPageState {
  items: MaintenanceDto[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  vehicleId: string;
  status: MaintenanceStatusDto | '';
  loading: boolean;
  error: string | null;
  editing: MaintenanceDto | null;
}

export class MaintenancesPage {
  private readonly container: HTMLElement;
  private readonly service: MaintenancesService;
  private readonly vehicleService: VehiclesService;
  private state: MaintenancesPageState = {
    items: [],
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 1,
    vehicleId: '',
    status: '',
    loading: true,
    error: null,
    editing: null,
  };
  private vehicles: VehicleDto[] = [];
  private vehiclesLoaded = false;
  private vehiclesPromise: Promise<boolean> | null = null;
  private feedbackEl: HTMLElement | null = null;
  private tableHost: HTMLElement | null = null;
  private formWrap: HTMLElement | null = null;
  private filterVehicleSelect: HTMLSelectElement | null = null;
  private filterStatusSelect: HTMLSelectElement | null = null;
  private destroyed = false;

  constructor(
    container: HTMLElement,
    service = new MaintenancesService(),
    vehicleService = new VehiclesService(),
  ) {
    this.container = container;
    this.service = service;
    this.vehicleService = vehicleService;
  }

  render(): void {
    clearElement(this.container);
    this.feedbackEl = createElement('div', 'mb-3');
    this.feedbackEl.setAttribute('aria-live', 'polite');

    const header = createElement('div', 'd-flex flex-wrap justify-content-between align-items-start gap-2 mb-4');
    const titleWrap = createElement('div');
    titleWrap.append(
      createElement('h1', 'h3 mb-1', 'Manutenções'),
      createElement(
        'p',
        'text-secondary mb-0',
        'Registre manutenções preventivas, corretivas e inspeções. Manutenções abertas tornam o veículo indisponível.',
      ),
    );
    const newBtn = createElement('button', 'btn btn-primary', 'Nova manutenção');
    newBtn.type = 'button';
    newBtn.addEventListener('click', () => void this.prepareForm(null));
    header.append(titleWrap, newBtn);

    const card = createElement('section', 'card border-0 shadow-sm');
    const body = createElement('div', 'card-body');
    this.tableHost = createElement('div');
    const tableHeader = createElement('div', 'd-flex justify-content-between align-items-center mb-2');
    const tableTitle = createElement('h2', 'h6 text-uppercase text-secondary mb-0', 'Manutenções registradas');
    const count = createElement('span', 'small text-secondary');
    count.id = 'maintenances-count';
    tableHeader.append(tableTitle, count);
    body.append(this.feedbackEl, tableHeader, this.tableHost);
    card.append(body);

    this.formWrap = createElement('div', 'mt-4');
    this.container.append(header, this.buildFilters(), card, this.formWrap);
    void this.loadVehicles();
    void this.load();
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  private buildFilters(): HTMLElement {
    const section = createElement('section', 'card border-0 shadow-sm mb-4');
    const body = createElement('div', 'card-body');
    body.append(createElement('h2', 'h6 text-uppercase text-secondary mb-3', 'Filtros'));

    const row = createElement('div', 'row g-3 align-items-end');

    const vehicleCol = createElement('div', 'col-12 col-md-5 col-lg-4');
    const vehicleLabel = createElement('label', 'form-label', 'Veículo');
    vehicleLabel.htmlFor = 'maintenances-filter-vehicle';
    const vehicleSelect = document.createElement('select');
    vehicleSelect.id = 'maintenances-filter-vehicle';
    vehicleSelect.className = 'form-select';
    this.appendOption(vehicleSelect, '', 'Todos os veículos');
    vehicleSelect.value = this.state.vehicleId;
    vehicleSelect.addEventListener('change', () => {
      this.state.vehicleId = vehicleSelect.value;
      this.state.page = 1;
      void this.load();
    });
    this.filterVehicleSelect = vehicleSelect;
    vehicleCol.append(vehicleLabel, vehicleSelect);

    const statusCol = createElement('div', 'col-12 col-md-4 col-lg-3');
    const statusLabel = createElement('label', 'form-label', 'Status');
    statusLabel.htmlFor = 'maintenances-filter-status';
    const statusSelect = document.createElement('select');
    statusSelect.id = 'maintenances-filter-status';
    statusSelect.className = 'form-select';
    this.appendOption(statusSelect, '', 'Todos os status');
    for (const [value, text] of STATUS_OPTIONS) {
      this.appendOption(statusSelect, value, text);
    }
    statusSelect.value = this.state.status;
    statusSelect.addEventListener('change', () => {
      this.state.status = statusSelect.value as MaintenanceStatusDto | '';
      this.state.page = 1;
      void this.load();
    });
    this.filterStatusSelect = statusSelect;
    statusCol.append(statusLabel, statusSelect);

    const clearCol = createElement('div', 'col-12 col-md-3 col-lg-3 d-grid');
    const clearBtn = createElement('button', 'btn btn-outline-secondary', 'Limpar filtros');
    clearBtn.type = 'button';
    clearBtn.addEventListener('click', () => {
      this.state.vehicleId = '';
      this.state.status = '';
      this.state.page = 1;
      if (this.filterVehicleSelect) this.filterVehicleSelect.value = '';
      if (this.filterStatusSelect) this.filterStatusSelect.value = '';
      void this.load();
    });
    clearCol.append(clearBtn);

    row.append(vehicleCol, statusCol, clearCol);
    body.append(row);
    section.append(body);
    return section;
  }

  private appendOption(select: HTMLSelectElement, value: string, text: string): void {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = text;
    select.append(option);
  }

  private async loadVehicles(force = false): Promise<boolean> {
    if (this.vehiclesLoaded && !force) return true;
    if (this.vehiclesPromise) return this.vehiclesPromise;

    const promise = (async () => {
      try {
        const result = await collectPaged<VehicleDto>((page, pageSize) =>
          this.vehicleService.list({ page, pageSize }),
        );
        if (this.destroyed) return false;
        if (!result.ok) {
          this.showPageFeedback(
            result.error.message || 'Não foi possível carregar os veículos.',
            'danger',
          );
          return false;
        }
        this.vehicles = result.data;
        this.vehiclesLoaded = true;
        this.refreshVehicleOptions();
        return true;
      } catch {
        if (!this.destroyed) {
          this.showPageFeedback('Não foi possível carregar os veículos.', 'danger');
        }
        return false;
      } finally {
        this.vehiclesPromise = null;
      }
    })();

    this.vehiclesPromise = promise;
    return promise;
  }

  private refreshVehicleOptions(): void {
    const select = this.filterVehicleSelect;
    if (!select) return;
    const current = this.state.vehicleId;
    clearElement(select);
    this.appendOption(select, '', 'Todos os veículos');
    for (const vehicle of this.vehicles) {
      this.appendOption(select, vehicle.id, this.vehicleOptionLabel(vehicle));
    }
    select.value = current;
  }

  private vehicleOptionLabel(vehicle: VehicleDto): string {
    const suffix = vehicle.status === 'inactive' ? ' (inativo)' : '';
    return `${vehicle.plate} — ${vehicle.brand} ${vehicle.model}${suffix}`;
  }

  private vehicleLabelById(id: string): string | null {
    const vehicle = this.vehicles.find((item) => item.id === id);
    return vehicle ? this.vehicleOptionLabel(vehicle) : null;
  }

  private async load(): Promise<void> {
    this.state.loading = true;
    this.state.error = null;
    this.renderTable();
    try {
      const result = await this.service.list({
        page: this.state.page,
        pageSize: this.state.pageSize,
        vehicleId: this.state.vehicleId || undefined,
        status: this.state.status || undefined,
      });
      if (this.destroyed) return;
      if (!result.ok) {
        this.state.error = result.error.message || 'Não foi possível carregar as manutenções.';
        this.state.items = [];
      } else {
        this.state.items = [...result.data.items];
        this.state.page = result.data.page;
        this.state.pageSize = result.data.pageSize;
        this.state.total = result.data.total;
        this.state.totalPages = result.data.totalPages || 1;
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

  private renderTable(): void {
    if (!this.tableHost) return;
    clearElement(this.tableHost);
    this.updateCount();

    if (this.state.loading) {
      this.tableHost.append(createLoadingState('Carregando manutenções...'));
      return;
    }
    if (this.state.error) {
      this.tableHost.append(createErrorState(this.state.error, () => void this.load()));
      return;
    }
    if (this.state.items.length === 0) {
      this.tableHost.append(
        createEmptyState(
          this.state.vehicleId || this.state.status
            ? 'Nenhuma manutenção encontrada para os filtros selecionados.'
            : 'Nenhuma manutenção cadastrada.',
        ),
      );
      this.tableHost.append(this.buildPagination());
      return;
    }

    const responsive = createElement('div', 'table-responsive');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    ['Veículo', 'Tipo', 'Descrição', 'Início', 'Fim', 'Custo', 'Status', 'Ações'].forEach((h, i) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = h;
      if (i === 7) th.className = 'text-end';
      hr.append(th);
    });
    thead.append(hr);
    const tbody = document.createElement('tbody');
    for (const item of this.state.items) tbody.append(this.renderRow(item));
    table.append(thead, tbody);
    responsive.append(table);
    this.tableHost.append(responsive, this.buildPagination());
  }

  private renderRow(item: MaintenanceDto): HTMLTableRowElement {
    const tr = document.createElement('tr');
    const td = (text: string) => {
      const cell = document.createElement('td');
      cell.textContent = text;
      return cell;
    };

    const descriptionTd = td(item.description);
    descriptionTd.title = item.description;

    tr.append(
      td(item.vehiclePlate),
      td(maintenanceTypeLabel(item.type)),
      descriptionTd,
      td(formatDateTimeBr(item.startAt)),
      td(formatDateTimeBr(item.endAt)),
      td(formatMoney(item.cost)),
    );

    const statusTd = document.createElement('td');
    const badge = createElement(
      'span',
      `badge ${maintenanceStatusBadgeClass(item.status)}`,
      maintenanceStatusLabel(item.status),
    );
    statusTd.append(badge);

    const actionsTd = document.createElement('td');
    actionsTd.className = 'text-end';
    const actions = createElement('div', 'btn-group btn-group-sm');

    if (item.status === 'scheduled' || item.status === 'in_progress') {
      const edit = createElement('button', 'btn btn-outline-primary', 'Editar');
      edit.type = 'button';
      edit.setAttribute('aria-label', `Editar manutenção do veículo ${item.vehiclePlate}`);
      edit.addEventListener('click', () => void this.prepareForm(item));
      actions.append(edit);
    }
    if (item.status === 'scheduled') {
      const start = createElement('button', 'btn btn-outline-success', 'Iniciar');
      start.type = 'button';
      start.setAttribute('aria-label', `Iniciar manutenção do veículo ${item.vehiclePlate}`);
      start.addEventListener('click', () => void this.handleStatus(item, 'in_progress', start));
      actions.append(start);
    }
    if (item.status === 'in_progress') {
      const complete = createElement('button', 'btn btn-outline-success', 'Concluir');
      complete.type = 'button';
      complete.setAttribute('aria-label', `Concluir manutenção do veículo ${item.vehiclePlate}`);
      complete.addEventListener('click', () => void this.handleStatus(item, 'completed', complete));
      actions.append(complete);
    }
    if (item.status === 'scheduled' || item.status === 'in_progress') {
      const cancel = createElement('button', 'btn btn-outline-danger', 'Cancelar');
      cancel.type = 'button';
      cancel.setAttribute('aria-label', `Cancelar manutenção do veículo ${item.vehiclePlate}`);
      cancel.addEventListener('click', () => void this.handleStatus(item, 'cancelled', cancel));
      actions.append(cancel);
    }

    if (actions.childElementCount === 0) {
      actionsTd.textContent = '—';
      actionsTd.classList.add('text-secondary');
    } else {
      actionsTd.append(actions);
    }

    tr.append(statusTd, actionsTd);
    return tr;
  }

  private updateCount(): void {
    const el = this.container.querySelector<HTMLElement>('#maintenances-count');
    if (!el) return;
    if (this.state.loading || this.state.error) {
      el.textContent = '';
      return;
    }
    const start = this.state.total === 0 ? 0 : (this.state.page - 1) * this.state.pageSize + 1;
    const end = Math.min(this.state.page * this.state.pageSize, this.state.total);
    el.textContent = `${start}-${end} de ${this.state.total} manutenção(ões)`;
  }

  private buildPagination(): HTMLElement {
    const nav = createElement('nav', 'd-flex justify-content-between align-items-center mt-3 gap-2 flex-wrap');
    nav.setAttribute('aria-label', 'Paginação de manutenções');
    const info = createElement(
      'span',
      'small text-secondary',
      `Página ${this.state.page} de ${this.state.totalPages}`,
    );
    const buttons = createElement('div', 'btn-group btn-group-sm');
    const prev = createElement('button', 'btn btn-outline-secondary', 'Anterior');
    prev.type = 'button';
    prev.disabled = this.state.page <= 1 || this.state.loading;
    prev.addEventListener('click', () => {
      this.state.page -= 1;
      void this.load();
    });
    const next = createElement('button', 'btn btn-outline-secondary', 'Próxima');
    next.type = 'button';
    next.disabled = this.state.page >= this.state.totalPages || this.state.loading;
    next.addEventListener('click', () => {
      this.state.page += 1;
      void this.load();
    });
    buttons.append(prev, next);
    nav.append(info, buttons);
    return nav;
  }

  private async prepareForm(item: MaintenanceDto | null): Promise<void> {
    if (item) {
      this.state.editing = item;
      this.renderForm(item);
      return;
    }
    const ready = await this.loadVehicles();
    if (!ready || this.destroyed) return;
    this.state.editing = null;
    this.renderForm(null);
  }

  private closeForm(): void {
    this.state.editing = null;
    if (this.formWrap) clearElement(this.formWrap);
  }

  private renderForm(item: MaintenanceDto | null): void {
    if (!this.formWrap) return;
    clearElement(this.formWrap);

    const card = createElement('section', 'card border-primary border-opacity-25 shadow-sm');
    card.setAttribute('aria-labelledby', 'maintenance-form-title');
    const body = createElement('div', 'card-body');
    const title = createElement('h2', 'h5 mb-3', item ? 'Editar manutenção' : 'Nova manutenção');
    title.id = 'maintenance-form-title';

    const feedback = createElement('div', 'mb-3');
    feedback.setAttribute('aria-live', 'polite');

    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'row g-3';

    const vehicleCol = createElement('div', 'col-12 col-md-6');
    const vehicleLabel = createElement('label', 'form-label', 'Veículo');
    vehicleLabel.htmlFor = 'maintenance-vehicle';
    const vehicleSelect = document.createElement('select');
    vehicleSelect.id = 'maintenance-vehicle';
    vehicleSelect.className = 'form-select';
    vehicleSelect.required = true;
    if (item) {
      this.appendOption(vehicleSelect, item.vehicleId, this.vehicleLabelById(item.vehicleId) ?? item.vehiclePlate);
      vehicleSelect.disabled = true;
      const hint = createElement('div', 'form-text', 'O veículo não pode ser alterado após a criação.');
      vehicleCol.append(vehicleLabel, vehicleSelect, hint);
    } else {
      this.appendOption(vehicleSelect, '', 'Selecione o veículo');
      for (const vehicle of this.vehicles) {
        if (vehicle.status === 'inactive') continue;
        this.appendOption(vehicleSelect, vehicle.id, this.vehicleOptionLabel(vehicle));
      }
      vehicleCol.append(vehicleLabel, vehicleSelect);
    }

    const type = this.selectField(
      'maintenance-type',
      'Tipo',
      item?.type ?? 'preventive',
      true,
      'col-12 col-md-6',
      TYPE_OPTIONS,
    );

    const descriptionCol = createElement('div', 'col-12');
    const descriptionLabel = createElement('label', 'form-label', 'Descrição');
    descriptionLabel.htmlFor = 'maintenance-description';
    const description = document.createElement('textarea');
    description.id = 'maintenance-description';
    description.className = 'form-control';
    description.rows = 2;
    description.maxLength = 1000;
    description.required = true;
    description.value = item?.description ?? '';
    descriptionCol.append(descriptionLabel, description);

    const startAt = this.inputField(
      'maintenance-start-at',
      'Início',
      toDatetimeLocalValue(item?.startAt),
      true,
      'col-12 col-md-6',
      'datetime-local',
    );
    const endAt = this.inputField(
      'maintenance-end-at',
      'Fim (opcional)',
      toDatetimeLocalValue(item?.endAt),
      false,
      'col-12 col-md-6',
      'datetime-local',
    );

    const cost = this.inputField(
      'maintenance-cost',
      'Custo (R$)',
      item?.cost ?? '',
      false,
      'col-12 col-md-4',
    );
    cost.input.placeholder = 'Ex.: 1.200,00';
    cost.input.inputMode = 'decimal';

    const notesCol = createElement('div', 'col-12');
    const notesLabel = createElement('label', 'form-label', 'Observações');
    notesLabel.htmlFor = 'maintenance-notes';
    const notes = document.createElement('textarea');
    notes.id = 'maintenance-notes';
    notes.className = 'form-control';
    notes.rows = 2;
    notes.maxLength = 2000;
    notes.value = item?.notes ?? '';
    notesCol.append(notesLabel, notes);

    if (item) {
      const statusCol = createElement('div', 'col-12');
      const statusLabel = createElement('span', 'form-label d-block', 'Status atual');
      const badge = createElement(
        'span',
        `badge ${maintenanceStatusBadgeClass(item.status)}`,
        maintenanceStatusLabel(item.status),
      );
      const hint = createElement(
        'span',
        'form-text d-inline-block ms-2',
        'Use as ações da tabela para iniciar, concluir ou cancelar.',
      );
      statusCol.append(statusLabel, badge, hint);
      form.append(vehicleCol, type.col, descriptionCol, startAt.col, endAt.col, cost.col, notesCol, statusCol);
    } else {
      form.append(vehicleCol, type.col, descriptionCol, startAt.col, endAt.col, cost.col, notesCol);
    }

    const actions = createElement('div', 'col-12 d-flex gap-2 justify-content-end');
    const cancel = createElement('button', 'btn btn-outline-secondary', 'Cancelar');
    cancel.type = 'button';
    cancel.addEventListener('click', () => this.closeForm());
    const submit = createElement(
      'button',
      'btn btn-primary',
      item ? 'Salvar alterações' : 'Criar manutenção',
    );
    submit.type = 'submit';
    actions.append(cancel, submit);
    form.append(actions);

    const fieldMap: Record<string, HTMLElement> = {
      vehicleId: vehicleSelect,
      type: type.select,
      description,
      startAt: startAt.input,
      endAt: endAt.input,
      cost: cost.input,
      notes,
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.handleSubmit(
        item,
        {
          vehicle: vehicleSelect,
          type: type.select,
          description,
          startAt: startAt.input,
          endAt: endAt.input,
          cost: cost.input,
          notes,
        },
        fieldMap,
        feedback,
        submit,
      );
    });

    body.append(title, feedback, form);
    card.append(body);
    this.formWrap.append(card);

    if (item) {
      type.select.focus();
    } else {
      vehicleSelect.focus();
    }
  }

  private inputField(
    id: string,
    label: string,
    value: string,
    required: boolean,
    colClass: string,
    type = 'text',
  ): { col: HTMLElement; input: HTMLInputElement } {
    const col = createElement('div', colClass);
    const lbl = createElement('label', 'form-label', label);
    lbl.htmlFor = id;
    const input = document.createElement('input');
    input.id = id;
    input.type = type;
    input.className = 'form-control';
    input.value = value;
    input.required = required;
    col.append(lbl, input);
    return { col, input };
  }

  private selectField(
    id: string,
    label: string,
    value: string,
    required: boolean,
    colClass: string,
    options: ReadonlyArray<readonly [string, string]>,
  ): { col: HTMLElement; select: HTMLSelectElement } {
    const col = createElement('div', colClass);
    const lbl = createElement('label', 'form-label', label);
    lbl.htmlFor = id;
    const select = document.createElement('select');
    select.id = id;
    select.className = 'form-select';
    select.required = required;
    for (const [optionValue, optionText] of options) {
      const option = document.createElement('option');
      option.value = optionValue;
      option.textContent = optionText;
      option.selected = optionValue === value;
      select.append(option);
    }
    col.append(lbl, select);
    return { col, select };
  }

  private normalizeOptional(value: string): string | null {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  private async handleSubmit(
    item: MaintenanceDto | null,
    fields: {
      vehicle: HTMLSelectElement;
      type: HTMLSelectElement;
      description: HTMLTextAreaElement;
      startAt: HTMLInputElement;
      endAt: HTMLInputElement;
      cost: HTMLInputElement;
      notes: HTMLTextAreaElement;
    },
    fieldMap: Record<string, HTMLElement>,
    feedback: HTMLElement,
    submit: HTMLButtonElement,
  ): Promise<void> {
    clearElement(feedback);
    for (const element of Object.values(fieldMap)) {
      element.classList.remove('is-invalid');
    }

    const vehicleId = fields.vehicle.value;
    const type = fields.type.value as MaintenanceTypeDto;
    const description = fields.description.value.trim();
    const startAt = fromDatetimeLocalValue(fields.startAt.value);
    const endAt = fields.endAt.value.trim() ? fromDatetimeLocalValue(fields.endAt.value) : null;
    const cost = parseMoneyInput(fields.cost.value);
    const notes = this.normalizeOptional(fields.notes.value);

    if (!item && !vehicleId) {
      fields.vehicle.classList.add('is-invalid');
      showAlert(feedback, 'Selecione o veículo.', 'warning');
      return;
    }
    if (!TYPE_VALUES.includes(type)) {
      fields.type.classList.add('is-invalid');
      showAlert(feedback, 'Selecione um tipo de manutenção válido.', 'warning');
      return;
    }
    if (!description) {
      fields.description.classList.add('is-invalid');
      showAlert(feedback, 'Informe a descrição da manutenção.', 'warning');
      return;
    }
    if (!startAt) {
      fields.startAt.classList.add('is-invalid');
      showAlert(feedback, 'Informe a data e hora de início.', 'warning');
      return;
    }
    if (fields.endAt.value.trim() && !endAt) {
      fields.endAt.classList.add('is-invalid');
      showAlert(feedback, 'Informe uma data e hora final válida.', 'warning');
      return;
    }
    if (endAt && new Date(endAt).getTime() < new Date(startAt).getTime()) {
      fields.endAt.classList.add('is-invalid');
      showAlert(feedback, 'A data final não pode ser anterior à inicial.', 'warning');
      return;
    }
    if (!cost.ok) {
      fields.cost.classList.add('is-invalid');
      showAlert(feedback, cost.message, 'warning');
      return;
    }

    submit.disabled = true;
    submit.textContent = 'Salvando...';
    try {
      const base = { type, description, startAt, endAt, cost: cost.value, notes };
      let result: ApiResult<MaintenanceDto>;
      if (item) {
        result = await this.service.update({ id: item.id, ...base });
      } else {
        result = await this.service.create({ vehicleId, ...base });
      }
      if (this.destroyed) return;
      if (!result.ok) {
        const field = getFieldFromErrorDetails(result.error.details);
        if (field) fieldMap[field]?.classList.add('is-invalid');
        showAlert(feedback, result.error.message || 'Não foi possível salvar a manutenção.', 'danger');
        return;
      }
      this.closeForm();
      this.showPageFeedback(
        item ? 'Manutenção atualizada com sucesso.' : 'Manutenção criada com sucesso.',
        'success',
      );
      await this.load();
      void this.loadVehicles(true);
    } catch (err) {
      if (!this.destroyed) {
        showAlert(feedback, getErrorMessage(err, 'Não foi possível salvar a manutenção.'), 'danger');
      }
    } finally {
      if (!this.destroyed) {
        submit.disabled = false;
        submit.textContent = item ? 'Salvar alterações' : 'Criar manutenção';
      }
    }
  }

  private async handleStatus(
    item: MaintenanceDto,
    status: MaintenanceStatusDto,
    trigger: HTMLButtonElement,
  ): Promise<void> {
    if (status === 'cancelled') {
      const confirmed = await confirmDialog({
        title: 'Cancelar manutenção',
        message: `Deseja cancelar a manutenção do veículo "${item.vehiclePlate}"? O registro é preservado, mas deixa de bloquear o veículo.`,
        confirmLabel: 'Cancelar manutenção',
        confirmVariant: 'danger',
      });
      if (!confirmed || this.destroyed) return;
    }

    const originalText = trigger.textContent ?? '';
    trigger.disabled = true;
    trigger.textContent = 'Salvando...';
    try {
      const result =
        status === 'cancelled'
          ? await this.service.cancel(item.id)
          : await this.service.update({ id: item.id, status });
      if (this.destroyed) return;
      if (!result.ok) {
        this.showPageFeedback(
          result.error.message || 'Não foi possível atualizar a manutenção.',
          'danger',
        );
        return;
      }
      const message =
        status === 'in_progress'
          ? 'Manutenção iniciada com sucesso.'
          : status === 'completed'
            ? 'Manutenção concluída com sucesso.'
            : 'Manutenção cancelada com sucesso.';
      this.showPageFeedback(message, 'success');
      await this.load();
      void this.loadVehicles(true);
    } catch (err) {
      if (!this.destroyed) {
        this.showPageFeedback(
          getErrorMessage(err, 'Não foi possível atualizar a manutenção.'),
          'danger',
        );
      }
    } finally {
      if (!this.destroyed) {
        trigger.disabled = false;
        trigger.textContent = originalText;
      }
    }
  }

  private showPageFeedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info'): void {
    if (this.feedbackEl) showAlert(this.feedbackEl, message, variant);
  }
}
