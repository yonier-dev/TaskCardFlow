import { Routes } from '@angular/router';
import { requireActiveBoard } from './core/active-board.guard';
import { requireSession } from './core/auth.guard';
import { environment } from './core/auth/environment';

const loadAuth = () => import('./features/auth/auth').then((module) => module.Auth);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', loadComponent: loadAuth, title: 'Iniciar sesión · TaskCardFlow' },
  {
    path: 'register',
    loadComponent: loadAuth,
    title: 'Registro · TaskCardFlow',
    data: { registration: true },
  },
  {
    path: 'boards',
    canActivate: [requireSession],
    loadComponent: () => import('./features/boards/boards').then((module) => module.Boards),
    title: 'Mis tableros · TaskCardFlow',
  },
  {
    path: 'boards/:boardId',
    canActivate: environment.mode === 'rest' ? [requireSession] : [requireSession, requireActiveBoard],
    loadComponent: () => environment.mode === 'rest'
      ? import('./features/kanban/board-context').then((module) => module.BoardContextView)
      : import('./features/kanban/kanban').then((module) => module.Kanban),
    title: 'Kanban · TaskCardFlow',
  },
  {
    path: 'design-system',
    loadComponent: () => import('./features/design-system/design-system').then((module) => module.DesignSystem),
    title: 'Sistema de diseño · TaskCardFlow',
  },
  { path: '**', redirectTo: 'login' },
];
