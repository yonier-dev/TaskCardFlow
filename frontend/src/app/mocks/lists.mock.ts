import { inject, Injectable, signal } from '@angular/core';
import { BoardList, CardPreview, isValidWip, LIST_NAME_MAX_LENGTH, ListDetails } from '../models/board-list';
import { BoardsMock } from './boards.mock';

const demoLists = [
  {
    name: 'Por hacer', wipLimit: 5,
    previewCards: [
      { title: 'Diseñar login', priority: 'Alta' },
      { title: 'Definir base de datos', priority: 'Media' },
    ],
  },
  { name: 'En progreso', wipLimit: 3, previewCards: [{ title: 'Revisar wireframes', priority: 'Alta' }] },
  { name: 'Hecho', wipLimit: 4, previewCards: [{ title: 'Recopilar requisitos', priority: 'Alta' }] },
] satisfies readonly (ListDetails & { previewCards: readonly CardPreview[] })[];

@Injectable({ providedIn: 'root' })
export class ListsMock {
  private readonly boards = inject(BoardsMock);
  private readonly records = signal<ReadonlyMap<string, readonly BoardList[]>>(new Map());

  initialize(boardId: string): void {
    if (!this.canManage(boardId) || this.records().has(boardId)) return;

    this.save(boardId, demoLists.map((details, position) => ({
      ...details,
      id: crypto.randomUUID(),
      boardId,
      position,
      archived: false,
    })));
  }

  listsFor(boardId: string): readonly BoardList[] {
    const board = this.boards.activeBoard(boardId);
    if (!board) return [];

    const lists = this.records().get(boardId) ?? [];
    return board.role === 'OBSERVADOR' ? lists.filter((list) => !list.archived) : lists;
  }

  create(boardId: string, details: ListDetails): BoardList | null {
    if (!this.canManage(boardId) || !this.validDetails(details)) return null;

    this.initialize(boardId);
    const lists = this.listsFor(boardId);
    const list: BoardList = {
      id: crypto.randomUUID(),
      boardId,
      position: lists.reduce((max, entry) => Math.max(max, entry.position), -1) + 1,
      name: details.name.trim(),
      wipLimit: details.wipLimit,
      archived: false,
      previewCards: [],
    };
    this.save(boardId, [...lists, list]);
    return list;
  }

  edit(boardId: string, id: string, details: ListDetails): boolean {
    if (!this.validDetails(details)) return false;
    return this.update(boardId, id, (list) => list.archived ? null : {
      ...list, name: details.name.trim(), wipLimit: details.wipLimit,
    });
  }

  setArchived(boardId: string, id: string, archived: boolean): boolean {
    return this.update(boardId, id, (list) => list.archived === archived ? null : { ...list, archived });
  }

  private canManage(boardId: string): boolean {
    return this.boards.activeBoard(boardId)?.role === 'ADMIN';
  }

  private validDetails({ name, wipLimit }: ListDetails): boolean {
    const trimmed = name.trim();
    return !!trimmed && trimmed.length <= LIST_NAME_MAX_LENGTH && isValidWip(wipLimit);
  }

  private update(
    boardId: string, id: string, change: (list: BoardList) => BoardList | null,
  ): boolean {
    if (!this.canManage(boardId)) return false;

    const lists = this.listsFor(boardId);
    const current = lists.find((list) => list.id === id);
    const next = current && change(current);
    if (!next) return false;

    this.save(boardId, lists.map((list) => list === current ? next : list));
    return true;
  }

  private save(boardId: string, lists: readonly BoardList[]): void {
    this.records.update((records) => new Map(records).set(boardId, lists));
  }
}
