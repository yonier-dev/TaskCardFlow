import { Component, signal } from '@angular/core';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { Navigation } from '../../shared/ui/navigation/navigation';

@Component({
  standalone: true,
  imports: [Dialog, Navigation],
  templateUrl: './design-system.html',
  styleUrl: './design-system.css',
})
export class DesignSystem {
  readonly showAccount = signal(true);
  readonly accountNotice = signal('');
  readonly palette = [
    ['Fondo', 'background', '#1A1B26'],
    ['Navegación y listas', 'navigation', '#212231'],
    ['Panel', 'panel', '#252638'],
    ['Tarjeta', 'card', '#2B2D42'],
    ['Acento', 'accent', '#8CA9F8'],
    ['Texto principal', 'text', '#E0E5F5'],
    ['Texto secundario', 'muted', '#A9B2D0'],
    ['Marca', 'brand', '#DEE3F2'],
    ['Salir', 'sign-out', '#AFB8D0'],
    ['Borde', 'border', '#383B53'],
    ['Divisor', 'divider', '#3A3D55'],
    ['Destructivo y WIP', 'danger', '#F7768E'],
    ['Prioridad alta', 'high-bg', '#4F3E26'],
    ['Texto de prioridad alta', 'high-text', '#E0AF68'],
    ['Prioridad media', 'medium-bg', '#3C3F57'],
    ['Completado', 'complete', '#9ECE6A'],
    ['Fondo de diálogo', 'overlay', '#11121B · 72 %'],
  ];
}
