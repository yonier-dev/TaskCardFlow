import { Routes } from '@angular/router';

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
    path: 'design-system',
    loadComponent: () => import('./features/design-system/design-system').then((module) => module.DesignSystem),
    title: 'Sistema de diseño · TaskCardFlow',
  },
  { path: '**', redirectTo: 'login' },
];
