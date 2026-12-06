import { Routes } from '@angular/router';
import { Home } from './features/home/home';

export const routes: Routes = [
  { path: '', component: Home, title: 'TaskCardFlow' },
  {
    path: 'design-system',
    loadComponent: () => import('./features/design-system/design-system').then((module) => module.DesignSystem),
    title: 'Sistema de diseño · TaskCardFlow',
  },
  { path: '**', redirectTo: '' },
];
