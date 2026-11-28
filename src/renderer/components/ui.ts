import type { CategoryDto, Paged } from '../../shared/dto';
import type { ApiResult } from '../../shared/result';
import { createElement, showAlert } from './dom';

declare global {
  interface Window {
    bootstrap?: {
      Modal: new (element: Element, options?: { backdrop?: boolean | 'static'; keyboard?: boolean }) => {
        show: () => void;
        hide: () => void;
        dispose: () => void;
      };
    };
  }
}

export function formatDateBr(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(date);
}

export function formatDateTimeBr(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(date);
}

export function formatCpf(value: string | null | undefined): string {
  if (!value) return '—';
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11) return value;
  return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

export function roleLabel(role: string): string {
  switch (role) {
    case 'admin':
      return 'Administrador';
    case 'instructor':
      return 'Instrutor';
    case 'student':
      return 'Aluno';
    default:
      return role;
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'active':
      return 'Ativo';
    case 'inactive':
      return 'Inativo';
    case 'completed':
      return 'Concluído';
    case 'cancelled':
      return 'Cancelado';
    default:
      return status;
  }
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'active':
      return 'text-bg-success';
    case 'inactive':
      return 'text-bg-secondary';
    case 'completed':
      return 'text-bg-primary';
    case 'cancelled':
      return 'text-bg-danger';
    default:
      return 'text-bg-light';
  }
}

export function vehicleStatusLabel(status: string): string {
  switch (status) {
    case 'available':
      return 'Disponível';
    case 'maintenance':
      return 'Em manutenção';
    case 'inactive':
      return 'Inativo';
    default:
      return status;
  }
}

export function vehicleStatusBadgeClass(status: string): string {
  switch (status) {
    case 'available':
      return 'text-bg-success';
    case 'maintenance':
      return 'text-bg-warning';
    case 'inactive':
      return 'text-bg-secondary';
    default:
      return 'text-bg-light';
  }
}

export function createLoadingState(text = 'Carregando...'): HTMLElement {
  const wrap = createElement('div', 'd-flex align-items-center gap-2 text-secondary py-3');
  wrap.setAttribute('role', 'status');
  wrap.setAttribute('aria-live', 'polite');
  const spinner = createElement('div', 'spinner-border spinner-border-sm text-primary');
  spinner.setAttribute('aria-hidden', 'true');
  wrap.append(spinner, createElement('span', '', text));
  return wrap;
}

export function createEmptyState(message: string): HTMLElement {
  const el = createElement('div', 'text-center text-secondary py-4 border rounded bg-light-subtle');
  el.textContent = message;
  return el;
}

export function createErrorState(message: string, onRetry?: () => void): HTMLElement {
  const wrap = createElement('div', 'vstack gap-2 align-items-start');
  const alertWrap = createElement('div', 'w-100');
  showAlert(alertWrap, message, 'danger');
  wrap.append(alertWrap);
  if (onRetry) {
    const btn = createElement('button', 'btn btn-outline-danger btn-sm', 'Tentar novamente');
    btn.type = 'button';
    btn.addEventListener('click', onRetry);
    wrap.append(btn);
  }
  return wrap;
}

export function confirmDialog(options: {
  title: string;
  message: string;
  confirmLabel?: string;
  confirmVariant?: 'danger' | 'primary';
}): Promise<boolean> {
  return new Promise((resolve) => {
    const modalEl = createElement('div', 'modal fade');
    modalEl.tabIndex = -1;
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.innerHTML = '';

    const dialog = createElement('div', 'modal-dialog modal-dialog-centered');
    const content = createElement('div', 'modal-content');
    const header = createElement('div', 'modal-header');
    const title = createElement('h2', 'modal-title h5', options.title);
    title.id = `confirm-title-${Math.random().toString(36).slice(2)}`;
    modalEl.setAttribute('aria-labelledby', title.id);
    const closeBtn = createElement('button', 'btn-close');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Fechar');
    header.append(title, closeBtn);

    const body = createElement('div', 'modal-body');
    body.append(createElement('p', 'mb-0', options.message));

    const footer = createElement('div', 'modal-footer');
    const cancelBtn = createElement('button', 'btn btn-outline-secondary', 'Cancelar');
    cancelBtn.type = 'button';
    const confirmBtn = createElement(
      'button',
      `btn btn-${options.confirmVariant ?? 'danger'}`,
      options.confirmLabel ?? 'Confirmar',
    );
    confirmBtn.type = 'button';
    footer.append(cancelBtn, confirmBtn);

    content.append(header, body, footer);
    dialog.append(content);
    modalEl.append(dialog);
    document.body.append(modalEl);

    const Modal = window.bootstrap?.Modal;
    let settled = false;
    const cleanup = (result: boolean): void => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    if (!Modal) {
      const result = window.confirm(`${options.title}\n\n${options.message}`);
      modalEl.remove();
      resolve(result);
      return;
    }

    const instance = new Modal(modalEl, { backdrop: 'static', keyboard: true });
    closeBtn.addEventListener('click', () => instance.hide());
    cancelBtn.addEventListener('click', () => instance.hide());
    confirmBtn.addEventListener('click', () => {
      cleanup(true);
      instance.hide();
    });
    modalEl.addEventListener('hidden.bs.modal', () => {
      cleanup(false);
      instance.dispose();
      modalEl.remove();
    });
    instance.show();
  });
}

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export function debounce<T extends (...args: never[]) => void>(fn: T, delayMs: number): (...args: Parameters<T>) => void {
  let timer: number | undefined;
  return (...args: Parameters<T>) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), delayMs);
  };
}

/** Formata um decimal (`"1200.00"`) como moeda brasileira. */
export function formatMoney(value: string | null | undefined): string {
  if (value === null || value === undefined || value.trim() === '') return '—';
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(num);
}

export type MoneyParseResult =
  | { readonly ok: true; readonly value: string | null }
  | { readonly ok: false; readonly message: string };

/**
 * Normaliza a digitação do usuário em decimal com 2 casas.
 *
 * Aceita `1200`, `1200.00`, `1.200,00`, `1,200.00` e prefixo `R$`.
 * Devolve `null` para campo vazio e rejeita valores negativos ou malformados.
 */
export function parseMoneyInput(raw: string): MoneyParseResult {
  const trimmed = raw.trim();
  if (trimmed === '') return { ok: true, value: null };

  let normalized = trimmed.replace(/R\$/gi, '').replace(/\s+/g, '');
  if (normalized.startsWith('-')) {
    return { ok: false, message: 'O custo não pode ser negativo.' };
  }

  const lastComma = normalized.lastIndexOf(',');
  const lastDot = normalized.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) {
    normalized =
      lastComma > lastDot
        ? normalized.replace(/\./g, '').replace(/,/g, '.')
        : normalized.replace(/,/g, '');
  } else if (lastComma >= 0) {
    normalized = normalized.replace(/,/g, '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '');
  }

  if (!/^\d{1,8}(\.\d{1,2})?$/.test(normalized)) {
    return { ok: false, message: 'Informe um custo válido, com até 2 casas decimais.' };
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, message: 'O custo não pode ser negativo.' };
  }
  return { ok: true, value: num.toFixed(2) };
}

/** Converte ISO 8601 para o valor aceito por `<input type="datetime-local">` no fuso local. */
export function toDatetimeLocalValue(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Converte o valor local de `<input type="datetime-local">` em ISO 8601 UTC. */
export function fromDatetimeLocalValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/** Rótulo legível de categoria: `Categoria A — Motocicletas e similares`. */
export function categoryOptionLabel(category: Pick<CategoryDto, 'name' | 'description'>): string {
  return category.description ? `${category.name} — ${category.description}` : category.name;
}

export function maintenanceTypeLabel(type: string): string {
  switch (type) {
    case 'preventive':
      return 'Preventiva';
    case 'corrective':
      return 'Corretiva';
    case 'inspection':
      return 'Inspeção';
    default:
      return type;
  }
}

export function maintenanceStatusLabel(status: string): string {
  switch (status) {
    case 'scheduled':
      return 'Agendada';
    case 'in_progress':
      return 'Em andamento';
    case 'completed':
      return 'Concluída';
    case 'cancelled':
      return 'Cancelada';
    default:
      return status;
  }
}

export function maintenanceStatusBadgeClass(status: string): string {
  switch (status) {
    case 'scheduled':
      return 'text-bg-secondary';
    case 'in_progress':
      return 'text-bg-warning';
    case 'completed':
      return 'text-bg-success';
    case 'cancelled':
      return 'text-bg-danger';
    default:
      return 'text-bg-light';
  }
}

/** Extrai `details.field` dos erros de validação do processo principal, se existir. */
export function getFieldFromErrorDetails(details: unknown): string | null {
  if (!details || typeof details !== 'object') return null;
  const field = (details as { field?: unknown }).field;
  return typeof field === 'string' && field.trim() !== '' ? field : null;
}

/**
 * Percorre todas as páginas de uma listagem paginada (limite de segurança de 50 páginas).
 * Usado apenas para alimentar `<select>` de formulários administrativos.
 */
export async function collectPaged<T>(
  fetchPage: (page: number, pageSize: number) => Promise<ApiResult<Paged<T>>>,
  pageSize = 100,
): Promise<ApiResult<T[]>> {
  const items: T[] = [];
  const maxPages = 50;
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page, pageSize);
    if (!result.ok) return { ok: false, error: result.error };
    items.push(...result.data.items);
    if (page >= result.data.totalPages || result.data.items.length === 0) {
      break;
    }
  }
  return { ok: true, data: items };
}

export function lessonStatusLabel(status: string): string {
  return status === 'rescheduled' ? 'Remarcada' : status === 'completed' ? 'Realizada' : maintenanceStatusLabel(status);
}

export function lessonStatusBadgeClass(status: string): string {
  return status === 'rescheduled' ? 'text-bg-info' : status === 'scheduled' ? 'text-bg-primary' : maintenanceStatusBadgeClass(status);
}

/** Extrai `details.code` (código de regra de negócio) dos erros devolvidos pelo processo principal. */
export function getBusinessCode(details: unknown): string | null {
  if (!details || typeof details !== 'object') return null;
  const code = (details as { code?: unknown }).code;
  return typeof code === 'string' && code.trim() !== '' ? code : null;
}
