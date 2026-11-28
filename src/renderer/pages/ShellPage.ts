import type { SessionDto } from '../../shared/dto';
import { clearElement, createElement, showAlert } from '../components/dom';
import { ROUTES, getRouteByHash, roleLabel, type RouteId } from '../types';
import { CategoriesPage } from './CategoriesPage';
import { InstructorsPage } from './InstructorsPage';
import { CalendarPage } from './CalendarPage';
import { LessonsPage } from './LessonsPage';
import { SettingsPage } from './SettingsPage';
import { NotificationsPage } from './NotificationsPage';
import { ReportsPage } from './ReportsPage';
import { TheoryPage } from './TheoryPage';
import { MaintenancesPage } from './MaintenancesPage';
import { StudentsPage } from './StudentsPage';
import { UsersPage } from './UsersPage';
import { VehiclesPage } from './VehiclesPage';

export interface ShellPageHandlers {
  readonly onLogout: () => Promise<void>;
  readonly onNavigate: (path: string) => void;
}

export class ShellPage {
  private readonly root: HTMLElement;
  private readonly handlers: ShellPageHandlers;
  private contentArea: HTMLElement | null = null;
  private feedbackArea: HTMLElement | null = null;
  private activeChild: { destroy: () => void } | null = null;

  constructor(root: HTMLElement, handlers: ShellPageHandlers) {
    this.root = root;
    this.handlers = handlers;
  }

  render(session: SessionDto, currentRouteId: RouteId): void {
    clearElement(this.root);

    const page = createElement('div', 'min-vh-100 d-flex flex-column');
    page.append(this.buildNav(session, currentRouteId));

    const main = createElement('main', 'container py-4 flex-grow-1');
    const feedback = createElement('div', 'mb-3');
    feedback.setAttribute('aria-live', 'polite');
    this.feedbackArea = feedback;

    const content = createElement('div');
    content.id = 'shell-content';
    this.contentArea = content;

    main.append(feedback, content);
    page.append(main);
    page.append(this.buildFooter());
    this.root.append(page);

    this.renderRouteContent(session, currentRouteId);
  }

  showFeedback(message: string, variant: 'danger' | 'success' | 'warning' | 'info' = 'danger'): void {
    if (this.feedbackArea) {
      showAlert(this.feedbackArea, message, variant);
    }
  }

  destroy(): void {
    this.activeChild?.destroy();
    this.activeChild = null;
    this.contentArea = null;
    this.feedbackArea = null;
    clearElement(this.root);
  }

  private buildNav(session: SessionDto, currentRouteId: RouteId): HTMLElement {
    const nav = createElement('nav', 'navbar navbar-expand-lg navbar-dark bg-primary');
    nav.setAttribute('aria-label', 'Navegação principal');

    const container = createElement('div', 'container');
    const brand = createElement('span', 'navbar-brand fw-semibold', 'Autoescola');
    brand.setAttribute('role', 'img');
    brand.setAttribute('aria-label', 'Autoescola');

    const toggler = createElement('button', 'navbar-toggler');
    toggler.type = 'button';
    toggler.setAttribute('data-bs-toggle', 'collapse');
    toggler.setAttribute('data-bs-target', '#main-nav');
    toggler.setAttribute('aria-controls', 'main-nav');
    toggler.setAttribute('aria-expanded', 'false');
    toggler.setAttribute('aria-label', 'Alternar navegação');
    const togglerIcon = createElement('span', 'navbar-toggler-icon');
    toggler.append(togglerIcon);

    const collapse = createElement('div', 'collapse navbar-collapse');
    collapse.id = 'main-nav';

    const navList = createElement('ul', 'navbar-nav me-auto mb-2 mb-lg-0');
    for (const route of ROUTES) {
      if (!route.showInNav) continue;
      if (route.allowedRoles && !route.allowedRoles.includes(session.role)) continue;

      const item = createElement('li', 'nav-item');
      const link = createElement('a', 'nav-link', route.label);
      link.href = route.path;
      if (route.id === currentRouteId) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      }
      link.addEventListener('click', (event) => {
        event.preventDefault();
        this.handlers.onNavigate(route.path);
      });
      item.append(link);
      navList.append(item);
    }

    const userArea = createElement('div', 'd-flex align-items-center gap-2 text-white');
    const userInfo = createElement('span', 'small');
    userInfo.textContent = `${session.name} (${roleLabel(session.role)})`;

    const logoutBtn = createElement('button', 'btn btn-outline-light btn-sm', 'Sair');
    logoutBtn.type = 'button';
    logoutBtn.addEventListener('click', () => {
      void this.handlers.onLogout();
    });

    userArea.append(userInfo, logoutBtn);
    collapse.append(navList, userArea);
    container.append(brand, toggler, collapse);
    nav.append(container);
    return nav;
  }

  private buildFooter(): HTMLElement {
    const footer = createElement('footer', 'py-3 border-top bg-white');
    const container = createElement('div', 'container small text-secondary');
    container.textContent = `Autoescola \u2022 Sessão local \u2022 ${new Date().getFullYear()}`;
    footer.append(container);
    return footer;
  }

  private renderRouteContent(session: SessionDto, currentRouteId: RouteId): void {
    if (!this.contentArea) return;
    this.activeChild?.destroy();
    this.activeChild = null;
    clearElement(this.contentArea);

    if (currentRouteId === 'admin-calendar') {
      const page = new CalendarPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-settings') {
      const page = new SettingsPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'notifications') {
      const page = new NotificationsPage(this.contentArea, session.role === 'admin');
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'reports') {
      const page = new ReportsPage(this.contentArea, session.role === 'admin');
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-theory') {
      const page = new TheoryPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'lessons') {
      const page = new LessonsPage(this.contentArea, session.role);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-users') {
      const page = new UsersPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-students') {
      const page = new StudentsPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-instructors') {
      const page = new InstructorsPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-vehicles') {
      const page = new VehiclesPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-categories') {
      const page = new CategoriesPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    if (currentRouteId === 'admin-maintenances') {
      const page = new MaintenancesPage(this.contentArea);
      page.render();
      this.activeChild = page;
      return;
    }

    const route = getRouteByHash(
      ROUTES.find((r) => r.id === currentRouteId)?.path ?? '#/dashboard',
    );
    const titleText = route?.label ?? 'Painel';

    const header = createElement('div', 'mb-4');
    header.append(
      createElement('h1', 'h3 mb-1', titleText),
      createElement(
        'p',
        'text-secondary mb-0',
        `Bem-vindo, ${session.name}. Esta é uma área placeholder da Etapa 5/US-12.`,
      ),
    );
    this.contentArea.append(header);

    if (currentRouteId === 'dashboard') {
      this.renderDashboard(session);
      return;
    }

    this.renderPlaceholderArea(session, currentRouteId);
  }

  private renderDashboard(session: SessionDto): void {
    if (!this.contentArea) return;

    const cards = createElement('div', 'row g-3');
    const items = this.dashboardCardsForRole(session);

    for (const item of items) {
      const col = createElement('div', 'col-12 col-md-6 col-xl-4');
      const card = createElement('section', 'card h-100 border-0 shadow-sm');
      const body = createElement('div', 'card-body');
      body.append(
        createElement('p', 'text-secondary small mb-1', item.kicker),
        createElement('h2', 'h5 mb-2', item.title),
        createElement('p', 'mb-0 text-secondary', item.description),
      );
      card.append(body);
      col.append(card);
      cards.append(col);
    }

    const note = createElement(
      'div',
      'alert alert-info mt-4 mb-0',
      'As funcionalidades de domínio (alunos, aulas, veículos, relatórios) serão entregues nas próximas etapas. O controle de acesso real permanece no processo principal.',
    );
    note.setAttribute('role', 'status');

    this.contentArea.append(cards, note);
  }

  private dashboardCardsForRole(
    session: SessionDto,
  ): Array<{ kicker: string; title: string; description: string }> {
    const common = [
      {
        kicker: 'Sessão',
        title: roleLabel(session.role),
        description: `Você está autenticado como ${session.name}.`,
      },
    ];

    if (session.role === 'admin') {
      return [
        ...common,
        {
          kicker: 'Administração',
          title: 'Usuários, alunos, instrutores e veículos',
          description:
            'Cadastre, edite e gerencie contas, alunos, instrutores, veículos, categorias e manutenções pela navegação administrativa.',
        },
        {
          kicker: 'Segurança',
          title: 'RBAC ativo',
          description: 'Permissões sensíveis são validadas no processo principal via IPC.',
        },
      ];
    }
    if (session.role === 'instructor') {
      return [
        ...common,
        {
          kicker: 'Instrutor',
          title: 'Agenda e alunos',
          description: 'Área reservada para acompanhamento de aulas e desempenho de alunos.',
        },
        {
          kicker: 'Acesso',
          title: 'Perfil restrito',
          description: 'Recursos administrativos não são acessíveis por este perfil.',
        },
      ];
    }
    return [
      ...common,
      {
        kicker: 'Aluno',
        title: 'Meu progresso',
        description: 'Área reservada para consultar aulas, frequência e desempenho.',
      },
      {
        kicker: 'Acesso',
        title: 'Perfil restrito',
        description: 'Você visualiza apenas informações permitidas ao seu perfil.',
      },
    ];
  }

  private renderPlaceholderArea(session: SessionDto, routeId: RouteId): void {
    if (!this.contentArea) return;
    const areaLabel =
      routeId === 'admin-area'
        ? 'administrativa'
        : routeId === 'instructor-area'
          ? 'do instrutor'
          : 'do aluno';

    const card = createElement('section', 'card border-0 shadow-sm');
    const body = createElement('div', 'card-body');
    body.append(
      createElement('h2', 'h5', `Área ${areaLabel}`),
      createElement(
        'p',
        'text-secondary mb-3',
        `Conteúdo específico do perfil ${roleLabel(session.role)} será implementado nas próximas etapas.`,
      ),
    );

    const list = createElement('ul', 'mb-0 text-secondary');
    const items =
      routeId === 'admin-area'
        ? [
            'Gerenciar usuários (menu Usuários)',
            'Gerenciar alunos (menu Alunos)',
            'Gerenciar instrutores (menu Instrutores)',
            'Gerenciar veículos (menu Veículos)',
            'Gerenciar categorias (menu Categorias)',
            'Gerenciar manutenções (menu Manutenções)',
            'Outras funcionalidades serão entregues nas próximas etapas',
          ]
        : routeId === 'instructor-area'
          ? ['Consultar agenda de aulas', 'Registrar desempenho', 'Acompanhar alunos vinculados']
          : ['Consultar aulas agendadas', 'Ver desempenho e frequência', 'Receber notificações'];
    for (const text of items) {
      list.append(createElement('li', '', text));
    }
    body.append(list);
    card.append(body);
    this.contentArea.append(card);
  }
}
