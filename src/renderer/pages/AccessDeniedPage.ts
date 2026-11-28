import { clearElement, createElement } from '../components/dom';

export interface AccessDeniedPageHandlers {
  readonly onGoDashboard: () => void;
  readonly onLogout: () => void;
}

export class AccessDeniedPage {
  private readonly root: HTMLElement;
  private readonly handlers: AccessDeniedPageHandlers;

  constructor(root: HTMLElement, handlers: AccessDeniedPageHandlers) {
    this.root = root;
    this.handlers = handlers;
  }

  render(attemptedPath: string | null): void {
    clearElement(this.root);

    const wrapper = createElement('main', 'container py-5');
    const row = createElement('div', 'row justify-content-center');
    const col = createElement('div', 'col-12 col-lg-7');
    const card = createElement('section', 'card border-warning shadow-sm');
    card.setAttribute('aria-labelledby', 'denied-title');
    const body = createElement('div', 'card-body p-4 p-md-5');

    const title = createElement('h1', 'h3 text-warning-emphasis mb-3', 'Acesso negado');
    title.id = 'denied-title';

    const message = createElement(
      'p',
      'mb-3',
      'Seu perfil não tem permissão para acessar esta área. Se precisar desse acesso, procure um administrador.',
    );

    body.append(title, message);

    if (attemptedPath) {
      const detail = createElement('p', 'small text-secondary mb-4');
      detail.append(document.createTextNode('Rota solicitada: '));
      const code = createElement('code', '', attemptedPath);
      detail.append(code);
      body.append(detail);
    }

    const actions = createElement('div', 'd-flex flex-wrap gap-2');
    const dashboardBtn = createElement('button', 'btn btn-primary', 'Ir para o painel');
    dashboardBtn.type = 'button';
    dashboardBtn.addEventListener('click', this.handlers.onGoDashboard);

    const logoutBtn = createElement('button', 'btn btn-outline-secondary', 'Sair');
    logoutBtn.type = 'button';
    logoutBtn.addEventListener('click', this.handlers.onLogout);

    actions.append(dashboardBtn, logoutBtn);
    body.append(actions);
    card.append(body);
    col.append(card);
    row.append(col);
    wrapper.append(row);
    this.root.append(wrapper);
  }

  destroy(): void {
    clearElement(this.root);
  }
}
