import { inject, Injectable, signal } from '@angular/core';
import { CARD_TITLE_MAX_LENGTH, CardDetails, KanbanCard } from '../models/card';
import { BoardsMock } from './boards.mock';
import { ListsMock } from './lists.mock';

interface CardRecord {
  readonly card: KanbanCard;
  readonly removed: boolean;
}

const demoCards = [
  [{ title: 'Diseñar login', priority: 'Alta' }, { title: 'Definir base de datos', priority: 'Media' }],
  [{ title: 'Revisar wireframes', priority: 'Alta' }],
  [{ title: 'Recopilar requisitos', priority: 'Alta' }],
] as const;

@Injectable({ providedIn: 'root' })
export class CardsMock {
  private readonly boards = inject(BoardsMock);
  private readonly lists = inject(ListsMock);
  private readonly records = signal<ReadonlyMap<string, readonly CardRecord[]>>(new Map());

  initialize(boardId: string): void {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN' || this.records().has(boardId)) return;

    const lists = this.lists.listsFor(boardId);
    if (!lists.length) return;

    const records = lists.flatMap((list) => (demoCards[list.position] ?? []).map((item, position) => ({
      card: { ...this.makeCard(list.id, position, { title: item.title, description: null }), previewPriority: item.priority },
      removed: false,
    })));
    this.save(boardId, records);
  }

  cardsFor(boardId: string): ReadonlyMap<string, readonly KanbanCard[]> {
    const visible = new Map<string, KanbanCard[]>();
    const ids = new Set(this.lists.listsFor(boardId).filter((list) => !list.archived).map((list) => list.id));

    for (const { card, removed } of this.records().get(boardId) ?? []) {
      if (removed || card.archived || !ids.has(card.listId)) continue;
      const entries = visible.get(card.listId) ?? [];
      entries.push(card);
      visible.set(card.listId, entries);
    }

    return visible;
  }

  create(boardId: string, listId: string, details: CardDetails): boolean {
    const normalized = this.normalize(details);
    if (!normalized || !this.canEdit(boardId) || !this.activeList(boardId, listId)) return false;

    this.initialize(boardId);
    const records = this.records().get(boardId) ?? [];
    const position = records.reduce((max, { card }) => card.listId === listId ? Math.max(max, card.position) : max, -1) + 1;
    this.save(boardId, [...records, { card: this.makeCard(listId, position, normalized), removed: false }]);
    return true;
  }

  edit(boardId: string, listId: string, cardId: string, details: CardDetails): boolean {
    const normalized = this.normalize(details);
    if (!normalized || !this.canEdit(boardId)) return false;

    return this.update(boardId, listId, cardId, (entry) => ({
      ...entry,
      card: { ...entry.card, ...normalized, updatedAt: new Date().toISOString() },
    }));
  }

  remove(boardId: string, listId: string, cardId: string): boolean {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN') return false;
    return this.update(boardId, listId, cardId, (entry) => ({
      card: { ...entry.card, updatedAt: new Date().toISOString() },
      removed: true,
    }));
  }

  private canEdit(boardId: string): boolean {
    const role = this.boards.activeBoard(boardId)?.role;
    return role === 'ADMIN' || role === 'MIEMBRO';
  }

  private activeList(boardId: string, listId: string): boolean {
    return this.lists.listsFor(boardId).some((list) => list.id === listId && !list.archived);
  }

  private update(
    boardId: string, listId: string, cardId: string, change: (entry: CardRecord) => CardRecord,
  ): boolean {
    if (!this.activeList(boardId, listId)) return false;

    const records = this.records().get(boardId) ?? [];
    const entry = records.find(({ card, removed }) =>
      card.id === cardId && card.listId === listId && !card.archived && !removed,
    );
    if (!entry) return false;

    this.save(boardId, records.map((record) => record === entry ? change(record) : record));
    return true;
  }

  private normalize(details: CardDetails): CardDetails | null {
    const title = details.title.trim();
    return title && title.length <= CARD_TITLE_MAX_LENGTH
      ? { title, description: details.description?.trim() || null }
      : null;
  }

  private makeCard(listId: string, position: number, details: CardDetails): KanbanCard {
    const now = new Date().toISOString();
    return {
      ...details, id: crypto.randomUUID(), listId, position, createdAt: now, updatedAt: now,
      dueAt: null, archived: false,
    };
  }

  private save(boardId: string, entries: readonly CardRecord[]): void {
    this.records.update((records) => new Map(records).set(boardId, entries));
  }
}
