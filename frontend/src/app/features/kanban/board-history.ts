import { Component, computed, inject, input, viewChild } from '@angular/core';
import { AUTH_MODE } from '../../core/auth/auth.models';
import { BoardsState } from '../boards/rest/boards-state';
import { BoardsMock } from '../../mocks/boards.mock';
import { Dialog } from '../../shared/ui/dialog/dialog';

@Component({
  selector: 'app-board-history',
  standalone: true,
  imports: [Dialog],
  template: `
    <app-dialog #panel label="Historial de actividades" (closed)="state?.closeHistory(boardId())">
      <div class="heading">
        <h2>Historial de actividades</h2>
        <button type="button" class="ui-button" autofocus (click)="panel.close()">Cerrar</button>
      </div>
      @if (state?.history()?.loading) {
        <p role="status">Cargando historial…</p>
      } @else if (state?.history()?.error; as error) {
        <p class="ui-error" role="alert">{{ error }}</p>
        <button type="button" class="ui-button" (click)="load()">Reintentar</button>
      } @else if (entries(); as activity) {
        <ol>
          @for (entry of activity; track entry.id) {
            <li>
              <p><strong>{{ entry.actorName ?? 'Nombre histórico no disponible' }}</strong> {{ entry.detail }}</p>
              <time [attr.datetime]="entry.createdAt">{{ formatDate(entry.createdAt) }}</time>
            </li>
          } @empty {
            <li>Aún no hay actividades en este tablero.</li>
          }
        </ol>
      }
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
  readonly state = inject(AUTH_MODE) === 'rest' ? inject(BoardsState) : null;
  private readonly boards = this.state ? null : inject(BoardsMock);
  private readonly panel = viewChild.required<Dialog>('panel');
  readonly boardId = input.required<string>();
  readonly entries = computed(() => this.state ? this.state.history().data : this.boards?.historyFor(this.boardId()));
  private readonly date = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

  formatDate(value: string): string {
    return this.date.format(new Date(value));
  }

  open(trigger: HTMLElement): void {
    const role = this.state ? this.state.context().data?.board.role : this.boards?.activeBoard(this.boardId())?.role;
    if (role !== 'ADMIN') return;
    this.load();
    this.panel().open(trigger);
  }

  load(): void {
    void this.state?.loadHistory(this.boardId());
  }
}
