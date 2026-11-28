import type { NotificationDto } from '../../shared/dto';
import { clearElement, createElement, showAlert } from '../components/dom';
import {
  createEmptyState,
  createErrorState,
  createLoadingState,
  formatDateTimeBr,
} from '../components/ui';

const TYPE_LABEL: Record<string, string> = {
  reminder: 'Lembrete',
  performance: 'Desempenho',
  reschedule: 'Remarcação',
  general: 'Geral',
};
const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendente',
  sent: 'Entregue',
  failed: 'Falhou',
  cancelled: 'Cancelada',
};

/** Caixa de notificações: aluno vê as suas (lembretes, remarcações, desempenho); admin vê o log completo. */
export class NotificationsPage {
  private page = 1;
  private readonly pageSize = 10;
  private unreadOnly = false;
  private destroyed = false;
  private listHost!: HTMLElement;
  private feedback!: HTMLElement;

  constructor(
    private readonly container: HTMLElement,
    private readonly isAdmin: boolean,
  ) {}

  render(): void {
    clearElement(this.container);
    this.feedback = createElement('div', 'mb-3');
    this.feedback.setAttribute('aria-live', 'polite');
    this.listHost = createElement('div');

    const header = createElement(
      'div',
      'd-flex flex-wrap justify-content-between align-items-center gap-2 mb-3',
    );
    const title = createElement('div');
    title.append(
      createElement('h1', 'h3 mb-1', 'Notificações'),
      createElement(
        'p',
        'text-secondary mb-0',
        this.isAdmin
          ? 'Log de todas as notificações geradas pelo sistema.'
          : 'Lembretes de aula, remarcações e retorno de desempenho.',
      ),
    );
    const toggle = createElement('div', 'form-check form-switch');
    const input = createElement('input', 'form-check-input');
    input.type = 'checkbox';
    input.id = 'notifications-unread';
    input.addEventListener('change', () => {
      this.unreadOnly = input.checked;
      this.page = 1;
      void this.load();
    });
    const label = createElement('label', 'form-check-label', 'Somente não lidas');
    label.htmlFor = 'notifications-unread';
    toggle.append(input, label);
    header.append(title, toggle);

    this.container.append(header, this.feedback, this.listHost);
    void this.load();
  }

  destroy(): void {
    this.destroyed = true;
    clearElement(this.container);
  }

  private async load(): Promise<void> {
    clearElement(this.listHost);
    this.listHost.append(createLoadingState('Carregando notificações...'));
    const result = await window.api.notifications.list({
      page: this.page,
      pageSize: this.pageSize,
      ...(this.unreadOnly ? { unreadOnly: true } : {}),
    });
    if (this.destroyed) return;
    clearElement(this.listHost);
    if (!result.ok) {
      this.listHost.append(createErrorState(result.error.message, () => void this.load()));
      return;
    }
    const { items, totalPages, total } = result.data;
    if (items.length === 0) {
      this.listHost.append(createEmptyState('Nenhuma notificação por aqui.'));
      return;
    }
    const list = createElement('div', 'list-group shadow-sm');
    for (const n of items) list.append(this.renderItem(n));
    const footer = createElement('div', 'd-flex justify-content-between align-items-center mt-3');
    const prev = createElement('button', 'btn btn-sm btn-outline-secondary', 'Anterior');
    prev.type = 'button';
    prev.disabled = this.page <= 1;
    prev.addEventListener('click', () => {
      this.page -= 1;
      void this.load();
    });
    const next = createElement('button', 'btn btn-sm btn-outline-secondary', 'Próxima');
    next.type = 'button';
    next.disabled = this.page >= totalPages;
    next.addEventListener('click', () => {
      this.page += 1;
      void this.load();
    });
    const nav = createElement('div', 'd-flex align-items-center gap-2');
    nav.append(prev, createElement('span', 'small', `Página ${this.page} de ${totalPages}`), next);
    footer.append(createElement('span', 'small text-secondary', `${total} notificação(ões)`), nav);
    this.listHost.append(list, footer);
  }

  private renderItem(n: NotificationDto): HTMLElement {
    const unread = n.readAt === null && n.status === 'sent';
    const item = createElement('div', `list-group-item${unread ? ' list-group-item-primary' : ''}`);
    const top = createElement('div', 'd-flex justify-content-between align-items-start gap-2');
    const left = createElement('div');
    left.append(
      createElement('div', 'fw-semibold', n.subject ?? TYPE_LABEL[n.type] ?? 'Notificação'),
      createElement('div', '', n.message),
    );
    const meta = createElement('div', 'text-end small text-secondary text-nowrap');
    meta.append(
      createElement('span', 'badge text-bg-light border me-1', TYPE_LABEL[n.type] ?? n.type),
      ...(this.isAdmin
        ? [
            createElement(
              'span',
              'badge text-bg-secondary me-1',
              STATUS_LABEL[n.status] ?? n.status,
            ),
          ]
        : []),
      createElement('div', '', formatDateTimeBr(n.sentAt ?? n.createdAt)),
    );
    top.append(left, meta);
    item.append(top);
    if (unread && !this.isAdmin) {
      const btn = createElement(
        'button',
        'btn btn-sm btn-outline-primary mt-2',
        'Marcar como lida',
      );
      btn.type = 'button';
      btn.addEventListener('click', () => {
        void window.api.notifications.markRead(n.id).then((r) => {
          if (!r.ok) {
            showAlert(this.feedback, r.error.message, 'danger');
            return;
          }
          void this.load();
        });
      });
      item.append(btn);
    }
    return item;
  }
}
