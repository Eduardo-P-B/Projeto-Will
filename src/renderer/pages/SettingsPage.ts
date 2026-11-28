import type { SettingDto } from '../../shared/dto';
import { clearElement, createElement, showAlert } from '../components/dom';
import { createErrorState, createLoadingState, formatDateTimeBr } from '../components/ui';

const SCOPE_LABEL: Record<string, [string, string]> = {
  federal: ['Piso federal', 'text-bg-dark'],
  state: ['Estadual', 'text-bg-info'],
  client: ['Autoescola', 'text-bg-primary'],
  project: ['Sistema', 'text-bg-secondary'],
};

/** Parâmetros legais e de negócio (US-37). Piso federal é somente leitura; o resto só pode endurecer. */
export class SettingsPage {
  private destroyed = false;
  private listHost!: HTMLElement;
  private feedback!: HTMLElement;

  constructor(private readonly container: HTMLElement) {}

  render(): void {
    clearElement(this.container);
    this.feedback = createElement('div', 'mb-3');
    this.feedback.setAttribute('aria-live', 'polite');
    this.listHost = createElement('div');
    const header = createElement('div', 'mb-3');
    header.append(
      createElement('h1', 'h3 mb-1', 'Parâmetros legais'),
      createElement(
        'p',
        'text-secondary mb-0',
        'O piso federal não pode ser alterado. Parâmetros da autoescola só podem endurecer as regras (ex.: turma de no máximo 15 alunos).',
      ),
    );
    this.container.append(header, this.feedback, this.listHost);
    void this.load();
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  private async load(): Promise<void> {
    clearElement(this.listHost);
    this.listHost.append(createLoadingState('Carregando parâmetros...'));
    const result = await window.api.settings.list();
    if (this.destroyed) return;
    clearElement(this.listHost);
    if (!result.ok) {
      this.listHost.append(createErrorState(result.error.message, () => void this.load()));
      return;
    }

    const wrap = createElement('div', 'table-responsive card border-0 shadow-sm');
    const table = createElement('table', 'table table-hover align-middle mb-0');
    const head = createElement('tr');
    for (const h of ['Parâmetro', 'Escopo', 'Valor', 'Base legal', 'Atualizado em', '']) {
      const th = createElement('th', '', h);
      th.scope = 'col';
      head.append(th);
    }
    const thead = createElement('thead', 'table-light');
    thead.append(head);
    const tbody = createElement('tbody');
    for (const s of result.data) tbody.append(this.renderRow(s));
    table.append(thead, tbody);
    wrap.append(table);
    this.listHost.append(wrap);
  }

  private renderRow(s: SettingDto): HTMLTableRowElement {
    const tr = createElement('tr');
    const name = createElement('td');
    name.append(
      createElement('div', 'fw-semibold', s.description ?? s.key),
      createElement('code', 'small text-secondary', s.key),
    );
    const [scopeLabel, scopeCls] = SCOPE_LABEL[s.scope] ?? [s.scope, 'text-bg-light'];
    const scope = createElement('td');
    scope.append(createElement('span', `badge ${scopeCls}`, scopeLabel));

    const valueCell = createElement('td');
    const actions = createElement('td', 'text-nowrap');
    if (s.editable) {
      const input = createElement('input', 'form-control form-control-sm');
      input.type = s.valueType === 'integer' ? 'number' : 'text';
      input.value = s.value;
      input.style.maxWidth = '140px';
      input.setAttribute('aria-label', `Valor de ${s.key}`);
      valueCell.append(input);
      const save = createElement('button', 'btn btn-sm btn-primary', 'Salvar');
      save.type = 'button';
      save.addEventListener('click', () => {
        save.disabled = true;
        const value: string | number | boolean =
          s.valueType === 'integer'
            ? Number(input.value)
            : s.valueType === 'boolean'
              ? input.value === 'true'
              : input.value;
        void window.api.settings
          .update({ id: s.id, value })
          .then((r) => {
            if (this.destroyed) return;
            if (!r.ok) {
              input.classList.add('is-invalid');
              showAlert(this.feedback, r.error.message, 'danger');
              return;
            }
            input.classList.remove('is-invalid');
            showAlert(this.feedback, 'Parâmetro atualizado.', 'success');
            void this.load();
          })
          .finally(() => {
            save.disabled = false;
          });
      });
      actions.append(save);
    } else {
      valueCell.append(createElement('span', 'fw-semibold', s.value));
      actions.append(createElement('span', 'badge text-bg-light border', 'Somente leitura'));
    }
    tr.append(
      name,
      scope,
      valueCell,
      createElement('td', 'small', s.legalReference ?? '—'),
      createElement('td', 'small', formatDateTimeBr(s.updatedAt)),
      actions,
    );
    return tr;
  }
}
