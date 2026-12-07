import { inject, Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { BoardLabel, LABEL_NAME_LIMIT, LabelDetails } from '../models/card-collaboration';
import { BoardsMock } from './boards.mock';

@Injectable({ providedIn: 'root' })
export class LabelsMock {
  private readonly boards = inject(BoardsMock);
  private readonly records = signal<readonly BoardLabel[]>([]);
  private readonly removed = new Subject<BoardLabel>();
  readonly removed$ = this.removed.asObservable();

  labelsFor(boardId: string): readonly BoardLabel[] {
    return this.boards.activeBoard(boardId)
      ? this.records().filter((label) => label.boardId === boardId) : [];
  }

  create(boardId: string, details: LabelDetails): BoardLabel | null {
    const normalized = this.validate(boardId, details);
    if (!normalized) return null;

    const label = { id: crypto.randomUUID(), boardId, ...normalized };
    this.records.update((records) => [...records, label]);
    return label;
  }

  edit(boardId: string, id: string, details: LabelDetails): boolean {
    const normalized = this.validate(boardId, details);
    if (!normalized || !this.labelsFor(boardId).some((label) => label.id === id)) return false;

    this.records.update((records) => records.map((label) => label.id === id ? { ...label, ...normalized } : label));
    return true;
  }

  remove(boardId: string, id: string): boolean {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN') return false;
    const label = this.labelsFor(boardId).find((entry) => entry.id === id);
    if (!label) return false;

    this.records.update((records) => records.filter((entry) => entry.id !== id));
    this.removed.next(label);
    return true;
  }

  private validate(boardId: string, details: LabelDetails): LabelDetails | null {
    const name = details.name.trim();
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN'
        || !name || name.length > LABEL_NAME_LIMIT || !/^#[0-9a-f]{6}$/i.test(details.color)) return null;
    return { name, color: details.color.toUpperCase() };
  }
}
