import { Component, computed, inject, input, viewChild } from '@angular/core';
import { AUTH_MODE } from '../../core/auth/auth.models';
import { BoardsState } from '../boards/rest/boards-state';
import { BoardsMock } from '../../mocks/boards.mock';
import { Dialog } from '../../shared/ui/dialog/dialog';

@Component({
  selector: 'app-board-history',
  standalone: true,
  imports: [Dialog],
  templateUrl: './board-history.html',
  styleUrl: './board-history.css',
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
