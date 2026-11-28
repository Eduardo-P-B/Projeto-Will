import type { RoleCode, SessionDto } from '../shared/dto';

export type RouteId =
  | 'login'
  | 'dashboard'
  | 'lessons'
  | 'admin-theory'
  | 'admin-calendar'
  | 'admin-settings'
  | 'notifications'
  | 'reports'
  | 'admin-area'
  | 'admin-users'
  | 'admin-students'
  | 'admin-instructors'
  | 'admin-vehicles'
  | 'admin-categories'
  | 'admin-maintenances'
  | 'instructor-area'
  | 'student-area'
  | 'access-denied';

export interface RouteDefinition {
  readonly id: RouteId;
  readonly path: string;
  readonly label: string;
  readonly requiresAuth: boolean;
  readonly allowedRoles: readonly RoleCode[] | null;
  readonly showInNav: boolean;
}

export interface AppState {
  readonly session: SessionDto | null;
  readonly loading: boolean;
  readonly globalError: string | null;
}

export const ROUTES: readonly RouteDefinition[] = [
  {
    id: 'login',
    path: '#/login',
    label: 'Entrar',
    requiresAuth: false,
    allowedRoles: null,
    showInNav: false,
  },
  {
    id: 'dashboard',
    path: '#/dashboard',
    label: 'Painel',
    requiresAuth: true,
    allowedRoles: null,
    showInNav: true,
  },
  {
    id: 'lessons',
    path: '#/aulas',
    label: 'Agenda',
    requiresAuth: true,
    allowedRoles: null,
    showInNav: true,
  },
  {
    id: 'admin-theory',
    path: '#/admin/teoria',
    label: 'Teoria e licenças',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-calendar',
    path: '#/admin/calendario',
    label: 'Calendário',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-settings',
    path: '#/admin/parametros',
    label: 'Parâmetros',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'notifications',
    path: '#/notificacoes',
    label: 'Notificações',
    requiresAuth: true,
    allowedRoles: ['admin', 'student'],
    showInNav: true,
  },
  {
    id: 'reports',
    path: '#/relatorio',
    label: 'Relatório',
    requiresAuth: true,
    allowedRoles: ['admin', 'student'],
    showInNav: true,
  },
  {
    id: 'admin-area',
    path: '#/admin',
    label: 'Área administrativa',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-users',
    path: '#/admin/usuarios',
    label: 'Usuários',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-students',
    path: '#/admin/alunos',
    label: 'Alunos',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-instructors',
    path: '#/admin/instrutores',
    label: 'Instrutores',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-vehicles',
    path: '#/admin/veiculos',
    label: 'Veículos',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-categories',
    path: '#/admin/categorias',
    label: 'Categorias',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'admin-maintenances',
    path: '#/admin/manutencoes',
    label: 'Manutenções',
    requiresAuth: true,
    allowedRoles: ['admin'],
    showInNav: true,
  },
  {
    id: 'instructor-area',
    path: '#/instrutor',
    label: 'Área do instrutor',
    requiresAuth: true,
    allowedRoles: ['instructor'],
    showInNav: true,
  },
  {
    id: 'student-area',
    path: '#/aluno',
    label: 'Área do aluno',
    requiresAuth: true,
    allowedRoles: ['student'],
    showInNav: true,
  },
  {
    id: 'access-denied',
    path: '#/acesso-negado',
    label: 'Acesso negado',
    requiresAuth: false,
    allowedRoles: null,
    showInNav: false,
  },
] as const;

export function getRouteByHash(hash: string): RouteDefinition | undefined {
  const normalized = hash === '' || hash === '#' ? '#/login' : hash;
  return ROUTES.find((route) => route.path === normalized);
}

export function getDefaultRouteForSession(session: SessionDto | null): string {
  return session ? '#/dashboard' : '#/login';
}

export function roleLabel(role: RoleCode): string {
  switch (role) {
    case 'admin':
      return 'Administrador';
    case 'instructor':
      return 'Instrutor';
    case 'student':
      return 'Aluno';
  }
}
