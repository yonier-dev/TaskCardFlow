import { inject, Injectable } from '@angular/core';
import { calculateBoardMetrics } from '../models/board-metrics';
import { BoardsMock } from './boards.mock';
import { CardsMock } from './cards.mock';
import { ListsMock } from './lists.mock';

@Injectable({ providedIn: 'root' })
export class BoardMetricsMock {
  private readonly boards = inject(BoardsMock);
  private readonly cards = inject(CardsMock);
  private readonly lists = inject(ListsMock);

  forBoard(boardId: string) {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN') return undefined;
    return calculateBoardMetrics(this.lists.listsFor(boardId), this.cards.cardsFor(boardId));
  }
}
