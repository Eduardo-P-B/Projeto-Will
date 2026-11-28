import type { StudentDto, StudentReportViewDto } from '../../shared/dto';
import { clearElement, createElement, showAlert } from '../components/dom';
import {
  collectPaged,
  createErrorState,
  createLoadingState,
  formatDateTimeBr,
} from '../components/ui';
import { StudentsService } from '../services/studentsService';

/** Relatório individual do aluno (RN-12), imprimível. Aluno vê o próprio; admin escolhe o aluno. */
export class ReportsPage {
  private destroyed = false;
  private reportHost!: HTMLElement;
  private feedback!: HTMLElement;

  constructor(
    private readonly container: HTMLElement,
    private readonly isAdmin: boolean,
  ) {}

  render(): void {
    clearElement(this.container);
    this.feedback = createElement('div', 'mb-3 no-print');
    this.feedback.setAttribute('aria-live', 'polite');
    this.reportHost = createElement('div');
    const header = createElement('div', 'mb-3 no-print');
    header.append(
      createElement('h1', 'h3 mb-1', 'Relatório do aluno'),
      createElement(
        'p',
        'text-secondary mb-0',
        'Aulas práticas, turmas teóricas, avaliações e observações do instrutor.',
      ),
    );
    this.container.append(header, this.feedback);
    if (this.isAdmin) void this.renderPicker();
    this.container.append(this.reportHost);
    if (!this.isAdmin) void this.loadReport(undefined);
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  private async renderPicker(): Promise<void> {
    const students = await collectPaged<StudentDto>((page, pageSize) =>
      new StudentsService().list({ page, pageSize }),
    );
    if (this.destroyed) return;
    if (!students.ok) {
      showAlert(this.feedback, students.error.message, 'danger');
      return;
    }
    const bar = createElement('div', 'card border-0 shadow-sm mb-3 no-print');
    const body = createElement('div', 'card-body d-flex flex-wrap gap-2 align-items-end');
    const col = createElement('div', 'flex-grow-1');
    const label = createElement('label', 'form-label', 'Aluno');
    label.htmlFor = 'report-student';
    const select = createElement('select', 'form-select');
    select.id = 'report-student';
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = 'Selecione...';
    select.append(empty);
    for (const s of students.data) {
      const o = document.createElement('option');
      o.value = s.id;
      o.textContent = s.fullName;
      select.append(o);
    }
    col.append(label, select);
    const btn = createElement('button', 'btn btn-primary', 'Gerar relatório');
    btn.type = 'button';
    btn.addEventListener('click', () => {
      if (!select.value) {
        showAlert(this.feedback, 'Selecione o aluno.', 'warning');
        return;
      }
      void this.loadReport(select.value);
    });
    body.append(col, btn);
    bar.append(body);
    this.container.insertBefore(bar, this.reportHost);
  }

  private async loadReport(studentId: string | undefined): Promise<void> {
    clearElement(this.reportHost);
    this.reportHost.append(createLoadingState('Gerando relatório...'));
    const result = await window.api.reports.student(studentId);
    if (this.destroyed) return;
    clearElement(this.reportHost);
    if (!result.ok) {
      this.reportHost.append(
        createErrorState(result.error.message, () => void this.loadReport(studentId)),
      );
      return;
    }
    this.reportHost.append(this.renderReport(result.data));
  }

  private renderReport(r: StudentReportViewDto): HTMLElement {
    const card = createElement('section', 'card border-0 shadow-sm');
    const body = createElement('div', 'card-body');
    const head = createElement('div', 'd-flex justify-content-between align-items-start mb-3');
    const title = createElement('div');
    title.append(
      createElement('h2', 'h4 mb-0', r.studentName),
      createElement('div', 'small text-secondary', `Emitido em ${formatDateTimeBr(r.generatedAt)}`),
    );
    const print = createElement('button', 'btn btn-outline-primary no-print', 'Imprimir');
    print.type = 'button';
    print.addEventListener('click', () => window.print());
    head.append(title, print);

    const stats = createElement('div', 'row g-3 mb-4');
    const stat = (label: string, value: number): void => {
      const col = createElement('div', 'col-6 col-md-3');
      const box = createElement('div', 'border rounded p-3 text-center');
      box.append(
        createElement('div', 'display-6', String(value)),
        createElement('div', 'small text-secondary', label),
      );
      col.append(box);
      stats.append(col);
    };
    stat('Aulas práticas', r.practicalLessons.total);
    stat('Realizadas', r.practicalLessons.completed);
    stat('Agendadas', r.practicalLessons.scheduled);
    stat('Canceladas', r.practicalLessons.cancelled);
    stat('Turmas teóricas', r.theoryEnrollments.total);

    body.append(head, stats, createElement('h3', 'h5', 'Avaliações'));
    if (r.evaluations.length === 0) {
      body.append(createElement('p', 'text-secondary', 'Nenhuma avaliação registrada.'));
    } else {
      const table = createElement('table', 'table table-sm align-middle');
      const thead = createElement('thead');
      const hr = createElement('tr');
      for (const h of ['Data', 'Nota', 'Observações']) {
        const th = createElement('th', '', h);
        th.scope = 'col';
        hr.append(th);
      }
      thead.append(hr);
      const tbody = createElement('tbody');
      for (const e of r.evaluations) {
        const tr = createElement('tr');
        tr.append(
          createElement('td', '', formatDateTimeBr(e.evaluatedAt)),
          createElement(
            'td',
            '',
            e.score !== undefined ? e.score.toFixed(1).replace('.', ',') : '—',
          ),
          createElement('td', '', e.notes ?? '—'),
        );
        tbody.append(tr);
      }
      table.append(thead, tbody);
      body.append(table);
    }
    card.append(body);
    return card;
  }
}
