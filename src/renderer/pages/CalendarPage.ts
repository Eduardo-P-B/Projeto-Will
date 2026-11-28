import type { MaintenanceDto, PracticalLessonDto, TheoryClassDto } from '../../shared/dto';
import { clearElement, createElement, showAlert } from '../components/dom';
import { collectPaged, createLoadingState, formatDateTimeBr } from '../components/ui';

type Kind = 'lesson' | 'theory' | 'maintenance' | 'holiday';

interface CalendarItem {
  readonly kind: Kind;
  readonly label: string;
  readonly detail: string;
  readonly start: Date;
}

const KIND_STYLE: Record<Kind, { cls: string; name: string }> = {
  lesson: { cls: 'text-bg-primary', name: 'Aula prática' },
  theory: { cls: 'text-bg-success', name: 'Turma teórica' },
  maintenance: { cls: 'text-bg-warning', name: 'Manutenção' },
  holiday: { cls: 'text-bg-danger', name: 'Feriado' },
};
const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MAX_PER_DAY = 3;

const dayKey = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const timeLabel = (d: Date): string =>
  d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

/** Calendário mensal unificado (US-22): aulas práticas, turmas teóricas, manutenções e feriados nacionais. */
export class CalendarPage {
  private cursor: Date;
  private destroyed = false;
  private gridHost!: HTMLElement;
  private detailHost!: HTMLElement;
  private feedback!: HTMLElement;
  private title!: HTMLElement;
  private itemsByDay = new Map<string, CalendarItem[]>();
  private selected: string | null = null;

  constructor(private readonly container: HTMLElement) {
    const now = new Date();
    this.cursor = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  render(): void {
    clearElement(this.container);
    this.feedback = createElement('div', 'mb-3');
    this.feedback.setAttribute('aria-live', 'polite');
    this.gridHost = createElement('div');
    this.detailHost = createElement('div', 'mt-3');
    this.title = createElement('h2', 'h4 mb-0');

    const header = createElement(
      'div',
      'd-flex flex-wrap justify-content-between align-items-center gap-2 mb-3',
    );
    const titleBox = createElement('div');
    titleBox.append(
      createElement('h1', 'h3 mb-1', 'Calendário'),
      createElement(
        'p',
        'text-secondary mb-0',
        'Aulas práticas, turmas teóricas, manutenções e feriados nacionais.',
      ),
    );
    const nav = createElement('div', 'd-flex align-items-center gap-2');
    const prev = this.navButton('‹', 'Mês anterior', () => this.move(-1));
    const next = this.navButton('›', 'Próximo mês', () => this.move(1));
    const today = createElement('button', 'btn btn-outline-secondary btn-sm', 'Hoje');
    today.type = 'button';
    today.addEventListener('click', () => {
      const n = new Date();
      this.cursor = new Date(n.getFullYear(), n.getMonth(), 1);
      this.selected = dayKey(n);
      void this.load();
    });
    nav.append(prev, this.title, next, today);
    header.append(titleBox, nav);

    const legend = createElement('div', 'd-flex flex-wrap gap-2 mb-3 small');
    for (const k of Object.values(KIND_STYLE))
      legend.append(createElement('span', `badge ${k.cls}`, k.name));

    this.container.append(header, legend, this.feedback, this.gridHost, this.detailHost);
    void this.load();
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  private navButton(text: string, label: string, onClick: () => void): HTMLButtonElement {
    const b = createElement('button', 'btn btn-outline-primary btn-sm', text);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  private move(delta: number): void {
    this.cursor = new Date(this.cursor.getFullYear(), this.cursor.getMonth() + delta, 1);
    this.selected = null;
    void this.load();
  }

  private async load(): Promise<void> {
    this.title.textContent = `${MONTHS[this.cursor.getMonth()]} de ${this.cursor.getFullYear()}`;
    clearElement(this.feedback);
    clearElement(this.gridHost);
    clearElement(this.detailHost);
    this.gridHost.append(createLoadingState('Carregando calendário...'));

    const from = new Date(this.cursor.getFullYear(), this.cursor.getMonth(), 1);
    const to = new Date(this.cursor.getFullYear(), this.cursor.getMonth() + 1, 1);
    const [lessons, classes, maintenances, holidays] = await Promise.all([
      collectPaged<PracticalLessonDto>((page, pageSize) =>
        window.api.lessons.list({ page, pageSize, from: from.toISOString(), to: to.toISOString() }),
      ),
      collectPaged<TheoryClassDto>((page, pageSize) =>
        window.api.theoryClasses.list({
          page,
          pageSize,
          from: from.toISOString(),
          to: to.toISOString(),
        }),
      ),
      collectPaged<MaintenanceDto>((page, pageSize) =>
        window.api.maintenances.list({ page, pageSize }),
      ),
      window.api.lookups.holidays(from.getFullYear()),
    ]);
    if (this.destroyed) return;

    const items: CalendarItem[] = [];
    const problems: string[] = [];
    if (lessons.ok) {
      for (const l of lessons.data) {
        if (l.status === 'cancelled' || l.status === 'rescheduled') continue;
        const start = new Date(l.startAt);
        items.push({
          kind: 'lesson',
          label: `${timeLabel(start)} ${l.studentName}`,
          detail: `Aula prática (${l.categoryCode}) — ${l.studentName} com ${l.instructorName}, veículo ${l.vehiclePlate}, ${formatDateTimeBr(l.startAt)}`,
          start,
        });
      }
    } else problems.push('aulas práticas');
    if (classes.ok) {
      for (const c of classes.data) {
        if (c.status === 'cancelled') continue;
        const start = new Date(c.startAt);
        items.push({
          kind: 'theory',
          label: `${timeLabel(start)} ${c.subject}`,
          detail: `Turma teórica — ${c.subject}, ${c.instructorName}, ${c.enrolledCount}/${c.capacity} vagas, ${formatDateTimeBr(c.startAt)}`,
          start,
        });
      }
    } else problems.push('turmas teóricas');
    if (maintenances.ok) {
      for (const m of maintenances.data) {
        if (m.status === 'cancelled') continue;
        const start = new Date(m.startAt);
        const end = m.endAt ? new Date(m.endAt) : start;
        for (
          let d = new Date(start.getFullYear(), start.getMonth(), start.getDate());
          d <= end;
          d.setDate(d.getDate() + 1)
        ) {
          if (d < from || d >= to) continue;
          items.push({
            kind: 'maintenance',
            label: `${m.vehiclePlate} em manutenção`,
            detail: `Manutenção — veículo ${m.vehiclePlate}: ${m.description}`,
            start: new Date(d),
          });
        }
      }
    } else problems.push('manutenções');
    if (holidays.ok) {
      for (const h of holidays.data) {
        const [y, mo, da] = h.date.split('-').map(Number);
        const d = new Date(y!, (mo ?? 1) - 1, da);
        if (d >= from && d < to)
          items.push({
            kind: 'holiday',
            label: h.name,
            detail: `Feriado nacional — ${h.name}`,
            start: d,
          });
      }
    } else {
      problems.push('feriados (sem conexão)');
    }
    if (problems.length > 0)
      showAlert(
        this.feedback,
        `Não foi possível carregar: ${problems.join(', ')}. O restante do calendário está atualizado.`,
        'warning',
      );

    this.itemsByDay = new Map();
    for (const item of items) {
      const key = dayKey(item.start);
      const list = this.itemsByDay.get(key) ?? [];
      list.push(item);
      this.itemsByDay.set(key, list);
    }
    for (const list of this.itemsByDay.values())
      list.sort((a, b) => a.start.getTime() - b.start.getTime());
    this.renderGrid();
    this.renderDetail();
  }

  private renderGrid(): void {
    clearElement(this.gridHost);
    const wrap = createElement('div', 'table-responsive card border-0 shadow-sm');
    const table = createElement('table', 'table table-bordered mb-0 align-top');
    table.setAttribute('role', 'grid');
    const head = createElement('tr');
    for (const w of WEEKDAYS) {
      const th = createElement('th', 'text-center small', w);
      th.scope = 'col';
      head.append(th);
    }
    const thead = createElement('thead', 'table-light');
    thead.append(head);
    const tbody = createElement('tbody');

    const first = new Date(this.cursor.getFullYear(), this.cursor.getMonth(), 1);
    const daysInMonth = new Date(
      this.cursor.getFullYear(),
      this.cursor.getMonth() + 1,
      0,
    ).getDate();
    const todayKey = dayKey(new Date());
    let day = 1 - first.getDay();
    while (day <= daysInMonth) {
      const tr = createElement('tr');
      for (let i = 0; i < 7; i += 1, day += 1) {
        const td = createElement('td');
        td.style.minWidth = '110px';
        td.style.height = '96px';
        if (day < 1 || day > daysInMonth) {
          td.className = 'bg-light';
          tr.append(td);
          continue;
        }
        const date = new Date(this.cursor.getFullYear(), this.cursor.getMonth(), day);
        const key = dayKey(date);
        const btn = createElement(
          'button',
          `btn btn-link p-0 text-decoration-none fw-semibold${key === todayKey ? ' text-primary' : ' text-body'}`,
          String(day),
        );
        btn.type = 'button';
        btn.setAttribute('aria-label', `Ver itens do dia ${day}`);
        btn.addEventListener('click', () => {
          this.selected = key;
          this.renderDetail();
        });
        td.append(btn);
        if (key === this.selected) td.classList.add('table-active');
        const items = this.itemsByDay.get(key) ?? [];
        for (const item of items.slice(0, MAX_PER_DAY)) {
          const chip = createElement(
            'div',
            `badge ${KIND_STYLE[item.kind].cls} d-block text-start text-truncate mt-1`,
            item.label,
          );
          chip.title = item.detail;
          td.append(chip);
        }
        if (items.length > MAX_PER_DAY)
          td.append(
            createElement(
              'div',
              'small text-secondary mt-1',
              `+${items.length - MAX_PER_DAY} mais`,
            ),
          );
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.append(table);
    this.gridHost.append(wrap);
  }

  private renderDetail(): void {
    clearElement(this.detailHost);
    if (this.selected === null) return;
    const items = this.itemsByDay.get(this.selected) ?? [];
    const [y, m, d] = this.selected.split('-');
    const card = createElement('section', 'card border-0 shadow-sm');
    const body = createElement('div', 'card-body');
    body.append(createElement('h2', 'h5', `${d}/${m}/${y}`));
    if (items.length === 0)
      body.append(createElement('p', 'text-secondary mb-0', 'Nada agendado neste dia.'));
    else {
      const list = createElement('ul', 'list-unstyled mb-0');
      for (const item of items) {
        const li = createElement('li', 'mb-2');
        li.append(
          createElement(
            'span',
            `badge ${KIND_STYLE[item.kind].cls} me-2`,
            KIND_STYLE[item.kind].name,
          ),
          createElement('span', '', item.detail),
        );
        list.append(li);
      }
      body.append(list);
    }
    card.append(body);
    this.detailHost.append(card);
    this.renderGrid();
  }
}
