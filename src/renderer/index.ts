import { AccessDeniedPage } from './pages/AccessDeniedPage';
import { LoginPage } from './pages/LoginPage';
import { ShellPage } from './pages/ShellPage';
import { AuthService } from './services/authService';
import { clearElement, createElement, showAlert } from './components/dom';
import {
  getDefaultRouteForSession,
  getRouteByHash,
  type AppState,
  type RouteDefinition,
  type RouteId,
} from './types';

class App {
  private readonly root: HTMLElement;
  private readonly authService: AuthService;
  private state: AppState = { session: null, loading: true, globalError: null };
  private activePage: { destroy: () => void } | null = null;
  private attemptedPath: string | null = null;
  private navigationVersion = 0;

  constructor(root: HTMLElement) {
    this.root = root;
    this.authService = new AuthService();
  }

  async init(): Promise<void> {
    window.addEventListener('hashchange', () => {
      void this.handleRouteChange();
    });

    await this.restoreSession();
    await this.handleRouteChange();
  }

  private async restoreSession(): Promise<void> {
    this.state = { ...this.state, loading: true, globalError: null };
    this.renderLoading();

    try {
      const result = await this.authService.session();
      if (result.ok) {
        this.state = { ...this.state, session: result.data, loading: false, globalError: null };
        return;
      }
      this.state = {
        ...this.state,
        session: null,
        loading: false,
        globalError: result.error.message || 'Não foi possível validar a sessão.',
      };
    } catch {
      this.state = {
        ...this.state,
        session: null,
        loading: false,
        globalError: 'Não foi possível conectar ao processo principal.',
      };
    }
  }

  private async handleRouteChange(): Promise<void> {
    const navVersion = ++this.navigationVersion;
    const hash = window.location.hash;
    const route = getRouteByHash(hash);

    if (!route) {
      this.navigate(getDefaultRouteForSession(this.state.session), true);
      return;
    }

    if (this.state.loading) {
      this.renderLoading();
      return;
    }

    const guardResult = this.guardRoute(route);
    if (guardResult.redirectTo) {
      if (guardResult.rememberAttempt) {
        this.attemptedPath = route.path;
      }
      this.navigate(guardResult.redirectTo, true);
      return;
    }

    if (navVersion !== this.navigationVersion) return;
    this.renderRoute(route.id);
  }

  private guardRoute(route: RouteDefinition): { redirectTo: string | null; rememberAttempt: boolean } {
    const { session } = this.state;

    if (route.id === 'login') {
      if (session) {
        return { redirectTo: '#/dashboard', rememberAttempt: false };
      }
      return { redirectTo: null, rememberAttempt: false };
    }

    if (route.requiresAuth && !session) {
      this.attemptedPath = route.path;
      return { redirectTo: '#/login', rememberAttempt: false };
    }

    if (route.requiresAuth && session && route.allowedRoles) {
      const allowed = route.allowedRoles.includes(session.role);
      if (!allowed) {
        this.attemptedPath = route.path;
        return { redirectTo: '#/acesso-negado', rememberAttempt: false };
      }
    }

    if (route.id === 'access-denied' && !session) {
      return { redirectTo: '#/login', rememberAttempt: false };
    }

    return { redirectTo: null, rememberAttempt: false };
  }

  private renderLoading(): void {
    this.destroyActivePage();
    clearElement(this.root);
    const container = createElement('main', 'container py-5');
    const card = createElement('div', 'd-flex align-items-center gap-3 text-secondary');
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');
    const spinner = createElement('div', 'spinner-border text-primary');
    spinner.setAttribute('aria-hidden', 'true');
    const text = createElement('span', '', 'Carregando sessão...');
    card.append(spinner, text);
    container.append(card);
    this.root.append(container);
  }

  private renderRoute(routeId: RouteId): void {
    this.destroyActivePage();
    clearElement(this.root);

    if (this.state.globalError && !this.state.session && routeId !== 'login') {
      const container = createElement('main', 'container py-5');
      const feedback = createElement('div');
      showAlert(feedback, this.state.globalError, 'danger');
      container.append(feedback);
      this.root.append(container);
      return;
    }

    if (routeId === 'login') {
      const page = new LoginPage(this.root, {
        onLogin: (input) => this.authService.login(input),
        onSuccess: (session) => {
          this.state = { ...this.state, session, globalError: null };
          this.attemptedPath = null;
          this.navigate('#/dashboard', true);
        },
      });
      page.render();
      if (this.state.globalError) {
        const feedback = this.root.querySelector<HTMLElement>('#login-feedback');
        if (feedback) {
          showAlert(feedback, this.state.globalError, 'warning');
        }
        this.state = { ...this.state, globalError: null };
      }
      this.activePage = page;
      return;
    }

    if (routeId === 'access-denied') {
      const page = new AccessDeniedPage(this.root, {
        onGoDashboard: () => this.navigate('#/dashboard'),
        onLogout: () => {
          void this.logout();
        },
      });
      page.render(this.attemptedPath);
      this.activePage = page;
      return;
    }

    if (!this.state.session) {
      this.navigate('#/login', true);
      return;
    }

    const page = new ShellPage(this.root, {
      onLogout: async () => {
        await this.logout();
      },
      onNavigate: (path) => this.navigate(path),
    });
    page.render(this.state.session, routeId);
    this.activePage = page;
  }

  private async logout(): Promise<void> {
    this.renderLoading();
    try {
      const result = await this.authService.logout();
      if (!result.ok) {
        this.state = { ...this.state, globalError: result.error.message || 'Não foi possível encerrar a sessão.' };
        // Even on logout failure, force local UI to login for safety; main is authority.
        this.state = { ...this.state, session: null };
        this.navigate('#/login', true);
        return;
      }
      this.state = { session: null, loading: false, globalError: null };
      this.attemptedPath = null;
      this.navigate('#/login', true);
    } catch {
      this.state = { session: null, loading: false, globalError: 'Não foi possível encerrar a sessão.' };
      this.navigate('#/login', true);
    }
  }

  private navigate(path: string, replace = false): void {
    const normalized = path.startsWith('#') ? path : `#${path}`;
    if (replace) {
      const url = `${window.location.pathname}${window.location.search}${normalized}`;
      window.history.replaceState(null, '', url);
      void this.handleRouteChange();
      return;
    }
    if (window.location.hash === normalized) {
      void this.handleRouteChange();
      return;
    }
    window.location.hash = normalized;
  }

  private destroyActivePage(): void {
    this.activePage?.destroy();
    this.activePage = null;
  }
}

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) {
    document.body.textContent = 'Erro: elemento raiz da aplicação não encontrado.';
    return;
  }

  const app = new App(root);
  void app.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
