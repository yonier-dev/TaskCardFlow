import { inject, Injectable, signal } from '@angular/core';
import { HistoryMock } from './history.mock';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CARD_PRIORITIES, CARD_TITLE_MAX_LENGTH, Card, CardDetails, CardSelectors } from '../models/card';
import { BoardsMock } from './boards.mock';
import { ListsMock } from './lists.mock';
import { LabelsMock } from './labels.mock';

export type CardSelectorResult =
  'success' | 'forbidden' | 'duplicate' | 'unknownMember' | 'invalidDate' | 'invalidPriority' | 'unavailable' | 'duplicateLabel' | 'unknownLabel';

export type CardMoveResult = 'success' | 'forbidden' | 'unavailable' | 'full';

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id) => b.includes(id));
}

interface CardRecord {
  readonly card: Card;
  readonly removed: boolean;
}

const demoCards = [
  [{ title: 'Diseñar login', priority: 'Alta' }, { title: 'Definir base de datos', priority: 'Media' }],
  [{ title: 'Revisar wireframes', priority: 'Alta' }],
  [{ title: 'Recopilar requisitos', priority: 'Alta' }],
] as const;

@Injectable({ providedIn: 'root' })
export class CardsMock {
  private readonly history = inject(HistoryMock);
  private readonly boards = inject(BoardsMock);
  private readonly lists = inject(ListsMock);
  private readonly labels = inject(LabelsMock);
  private readonly records = signal<ReadonlyMap<string, readonly CardRecord[]>>(new Map());

  constructor() {
    this.labels.removed$.pipe(takeUntilDestroyed()).subscribe(({ boardId, id }) => {
      const entries = this.records().get(boardId);
      if (!entries?.some(({ card }) => card.labelIds.includes(id))) return;

      this.save(boardId, entries.map((entry) => entry.card.labelIds.includes(id) ? {
        ...entry,
        card: {
          ...entry.card,
          labelIds: entry.card.labelIds.filter((labelId) => labelId !== id),
          updatedAt: new Date().toISOString(),
        },
      } : entry));
    });

    this.boards.memberRemoved$.pipe(takeUntilDestroyed()).subscribe(({ boardId, id }) => {
      const entries = this.records().get(boardId);
      if (!entries?.some(({ card }) => card.assigneeIds.includes(id))) return;

      this.save(boardId, entries.map((entry) => entry.card.assigneeIds.includes(id) ? {
        ...entry,
        card: {
          ...entry.card,
          assigneeIds: entry.card.assigneeIds.filter((memberId) => memberId !== id),
          updatedAt: new Date().toISOString(),
        },
      } : entry));
    });
  }

  initialize(boardId: string): void {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN' || this.records().has(boardId)) return;

    const lists = this.lists.listsFor(boardId);
    if (!lists.length) return;

    const records = lists.flatMap((list) => (demoCards[list.position] ?? []).map((item, position) => ({
      card: { ...this.makeCard(list.id, position, { title: item.title, description: null }), priority: item.priority },
      removed: false,
    })));
    this.save(boardId, records);
  }

  cardsFor(boardId: string): ReadonlyMap<string, readonly Card[]> {
    const visible = new Map<string, Card[]>();
    const ids = new Set(this.lists.listsFor(boardId).filter((list) => !list.archived).map((list) => list.id));

    for (const { card, removed } of this.records().get(boardId) ?? []) {
      if (removed || card.archived || !ids.has(card.listId)) continue;
      const entries = visible.get(card.listId) ?? [];
      entries.push(card);
      visible.set(card.listId, entries);
    }

    for (const cards of visible.values()) cards.sort((a, b) => a.position - b.position);
    return visible;
  }

  activeCard(boardId: string, listId: string, cardId: string): Card | undefined {
    if (!this.activeList(boardId, listId)) return undefined;

    return this.records().get(boardId)?.find(({ card, removed }) =>
      card.id === cardId && card.listId === listId && !card.archived && !removed,
    )?.card;
  }

  isFull(boardId: string, listId: string): boolean {
    const list = this.lists.listsFor(boardId).find(({ id, archived }) => id === listId && !archived);
    return !!list && list.wipLimit !== null
      && (this.cardsFor(boardId).get(listId)?.length ?? 0) >= list.wipLimit;
  }

  move(boardId: string, sourceId: string, cardId: string, destinationId: string, beforeId: string | null): CardMoveResult {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN') return 'forbidden';

    const moved = this.activeCard(boardId, sourceId, cardId);
    if (!moved || !this.activeList(boardId, destinationId)) return 'unavailable';
    if (sourceId !== destinationId && this.isFull(boardId, destinationId)) return 'full';

    const ordered = [...(this.cardsFor(boardId).get(destinationId) ?? [])];
    if (sourceId === destinationId && beforeId === cardId) return 'success';
    const remaining = ordered.filter(({ id }) => id !== cardId);
    const index = beforeId === null ? remaining.length : remaining.findIndex(({ id }) => id === beforeId);
    if (index === -1) return 'unavailable';

    const records = this.records().get(boardId) ?? [];
    const positions = ordered.map(({ position }) => position);
    if (sourceId !== destinationId) positions.push(this.nextPosition(records, destinationId));

    remaining.splice(index, 0, moved);
    const updates = new Map(remaining.map(({ id }, i) => [id, positions[i]]));
    if (sourceId === destinationId && remaining.every((card, i) => card.id === ordered[i].id)) return 'success';
    const now = new Date().toISOString();
    this.save(boardId, records.map((entry) => {
      const position = updates.get(entry.card.id);
      if (position === undefined || (entry.card.listId === destinationId && entry.card.position === position)) return entry;
      return { ...entry, card: { ...entry.card, listId: destinationId, position, updatedAt: now } };
    }));
    const destination = this.lists.listsFor(boardId).find(({ id }) => id === destinationId);
    this.history.record(boardId, sourceId === destinationId ? 'TARJETA_REORDENADA' : 'TARJETA_MOVIDA',
      (sourceId === destinationId ? 'reordenó «' : 'movió «') + moved.title + '» en «' + destination?.name + '».', cardId);
    return 'success';
  }

  create(boardId: string, listId: string, details: CardDetails): boolean {
    const normalized = this.normalize(details);
    if (!normalized || !this.canEdit(boardId) || !this.activeList(boardId, listId)) return false;

    this.initialize(boardId);
    const records = this.records().get(boardId) ?? [];
    if (this.isFull(boardId, listId)) return false;
    const position = this.nextPosition(records, listId);
    const card = this.makeCard(listId, position, normalized);
    this.save(boardId, [...records, { card, removed: false }]);
    this.history.record(boardId, 'TARJETA_CREADA', 'creó la tarjeta «' + card.title + '».', card.id);
    return true;
  }

  edit(boardId: string, listId: string, cardId: string, details: CardDetails): boolean {
    const normalized = this.normalize(details);
    if (!normalized || !this.canEdit(boardId)) return false;

    return this.update(boardId, listId, cardId, (entry) => {
      if (entry.card.title === normalized.title && entry.card.description === normalized.description) return entry;
      return { ...entry, card: { ...entry.card, ...normalized, updatedAt: new Date().toISOString() } };
    }, 'TARJETA_EDITADA', 'editó la tarjeta');
  }

  updateSelectors(boardId: string, listId: string, cardId: string, details: CardSelectors): CardSelectorResult {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN') return 'forbidden';

    const { assigneeIds, dueDate, priority, labelIds } = details;
    if (labelIds) {
      if (new Set(labelIds).size !== labelIds.length) return 'duplicateLabel';
      const labels = new Set(this.labels.labelsFor(boardId).map(({ id }) => id));
      if (labelIds.some((id) => !labels.has(id))) return 'unknownLabel';
    }
    const unique = new Set(assigneeIds);
    if (unique.size !== assigneeIds.length) return 'duplicate';

    const members = new Set(this.boards.peopleForCards(boardId).map(({ id }) => id));
    if (assigneeIds.some((id) => !members.has(id))) return 'unknownMember';
    if (priority !== null && !CARD_PRIORITIES.includes(priority)) return 'invalidPriority';

    let dueAt: string | null = null;
    if (dueDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || dueDate.startsWith('0000')) return 'invalidDate';

      const date = new Date(dueDate + 'T00:00:00Z');
      if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dueDate) return 'invalidDate';
      dueAt = date.toISOString();
    }

    const saved = this.update(boardId, listId, cardId, (entry) => {
      const card = entry.card;
      if (sameIds(assigneeIds, card.assigneeIds) && (!labelIds || sameIds(labelIds, card.labelIds))
          && card.dueAt === dueAt && card.priority === priority) return entry;

      return { ...entry, card: { ...card, assigneeIds: [...assigneeIds], dueAt, priority,
        labelIds: labelIds ? [...labelIds] : card.labelIds, updatedAt: new Date().toISOString() } };
    }, 'SELECTORES_ACTUALIZADOS', (before, after) => {
      const changes = [
        !sameIds(before.assigneeIds, after.assigneeIds) && 'responsables',
        !sameIds(before.labelIds, after.labelIds) && 'etiquetas',
        before.dueAt !== after.dueAt && 'vencimiento',
        before.priority !== after.priority && 'prioridad',
      ].filter(Boolean);
      return 'actualizó ' + changes.join(', ') + ' de';
    });
    return saved ? 'success' : 'unavailable';
  }

  remove(boardId: string, listId: string, cardId: string): boolean {
    if (this.boards.activeBoard(boardId)?.role !== 'ADMIN') return false;
    return this.update(boardId, listId, cardId, (entry) => ({
      card: { ...entry.card, updatedAt: new Date().toISOString() },
      removed: true,
    }), 'TARJETA_RETIRADA', 'retiró la tarjeta');
  }

  private nextPosition(records: readonly CardRecord[], listId: string): number {
    return records.reduce((max, { card }) => card.listId === listId ? Math.max(max, card.position) : max, -1) + 1;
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
    action: string, verb: string | ((before: Card, after: Card) => string),
  ): boolean {
    if (!this.activeList(boardId, listId)) return false;

    const records = this.records().get(boardId) ?? [];
    const entry = records.find(({ card, removed }) =>
      card.id === cardId && card.listId === listId && !card.archived && !removed,
    );
    if (!entry) return false;

    const next = change(entry);
    if (next === entry) return true;
    this.save(boardId, records.map((record) => record === entry ? next : record));
    const description = typeof verb === 'string' ? verb : verb(entry.card, next.card);
    this.history.record(boardId, action, description + ' «' + next.card.title + '».', cardId);
    return true;
  }

  private normalize(details: CardDetails): CardDetails | null {
    const title = details.title.trim();
    return title && title.length <= CARD_TITLE_MAX_LENGTH
      ? { title, description: details.description?.trim() || null }
      : null;
  }

  private makeCard(listId: string, position: number, details: CardDetails): Card {
    const now = new Date().toISOString();
    return {
      ...details, id: crypto.randomUUID(), listId, position, createdAt: now, updatedAt: now,
      dueAt: null, archived: false, priority: null, assigneeIds: [], labelIds: [],
    };
  }

  private save(boardId: string, entries: readonly CardRecord[]): void {
    this.records.update((records) => new Map(records).set(boardId, entries));
  }
}
