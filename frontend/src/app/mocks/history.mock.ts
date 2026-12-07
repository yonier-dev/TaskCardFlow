import { inject, Injectable, signal } from '@angular/core';
import { AuthMock } from './auth.mock';

export interface ActivityEntry {
  readonly id: string;
  readonly boardId: string;
  readonly cardId: string | null;
  readonly actorId: string;
  readonly actorName: string;
  readonly action: string;
  readonly detail: string;
  readonly createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class HistoryMock {
  private readonly auth = inject(AuthMock);
  private readonly records = signal<ReadonlyMap<string, readonly ActivityEntry[]>>(new Map());

  record(boardId: string, action: string, detail: string, cardId: string | null = null): void {
    const actor = this.auth.user();
    if (!actor) return;
    const entry = {
      id: crypto.randomUUID(), boardId, cardId, actorId: actor.id, actorName: actor.name,
      action, detail, createdAt: new Date().toISOString(),
    };
    this.records.update((records) => new Map(records).set(boardId, [entry, ...(records.get(boardId) ?? [])]));
  }

  // The board service is the role-checked read entry point.
  entries(boardId: string): readonly ActivityEntry[] {
    return this.records().get(boardId) ?? [];
  }
}
