import { Component, computed, inject, input, viewChild } from '@angular/core';
import { BoardsMock } from '../../mocks/boards.mock';
import { Dialog } from '../../shared/ui/dialog/dialog';

@Component({
  selector: 'app-board-history',
  standalone: true,
  imports: [Dialog],
  template: `
    <app-dialog #panel label="Historial de actividades">
      <div class="heading">
        <h2>Historial de actividades</h2>
        <button type="button" class="ui-button" autofocus (click)="panel.close()">Cerrar</button>
      </div>
      <ol>
        @for (entry of entries(); track entry.id) {
          <li>
            <p><strong>{{ entry.actorName }}</strong> {{ entry.detail }}</p>
            <time [attr.datetime]="entry.createdAt">{{ formatDate(entry.createdAt) }}</time>
          </li>
        } @empty {
          <li>Aún no hay actividades en este tablero.</li>
        }
      </ol>
    </app-dialog>
  `,
  styles: `
    @media (width >= 768px) { app-dialog { --dialog-width: 440px; } }
    .heading { display: flex; align-items: start; justify-content: space-between; gap: .5rem; }
    h2, p { margin: 0; overflow-wrap: anywhere; }
    ol { list-style: none; padding: 0; margin: .75rem 0 0; display: grid; justify-items: start; gap: .75rem; }
    li { max-width: 100%; border: 1px solid var(--color-border); border-radius: var(--radius-field); padding: .65rem; }
    time { color: var(--color-muted); font-size: .75rem; }
  `,
})
export class BoardHistory {
  private readonly boards = inject(BoardsMock);
  private readonly panel = viewChild.required<Dialog>('panel');
  readonly boardId = input.required<string>();
  readonly entries = computed(() => this.boards.historyFor(this.boardId()));
  private readonly date = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

  formatDate(value: string): string {
    return this.date.format(new Date(value));
  }

  open(trigger: HTMLElement): void {
    if (this.boards.activeBoard(this.boardId())?.role === 'ADMIN') this.panel().open(trigger);
  }
}
