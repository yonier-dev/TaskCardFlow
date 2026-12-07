import { inject, Injectable, signal } from '@angular/core';
import { HistoryMock } from './history.mock';
import { BoardList, isValidWip, LIST_NAME_MAX_LENGTH, ListDetails } from '../models/board-list';
import { BoardsMock } from './boards.mock';

const demoLists = [
  { name: 'Por hacer', wipLimit: 5 },
  { name: 'En progreso', wipLimit: 3 },
  { name: 'Hecho', wipLimit: 4 },
] satisfies readonly ListDetails[];

@Injectable({ providedIn: 'root' })
export class ListsMock {
  private readonly history = inject(HistoryMock);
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
    };
    this.save(boardId, [...lists, list]);
    this.history.record(boardId, 'LISTA_CREADA', 'creó la lista «' + list.name + '».');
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
    if (!current || !next) return false;

    if (current.name === next.name && current.wipLimit === next.wipLimit && current.archived === next.archived) return true;
    const verb = current.archived === next.archived ? 'editó' : next.archived ? 'archivó' : 'restauró';
    const action = current.archived === next.archived ? 'LISTA_EDITADA' : next.archived ? 'LISTA_ARCHIVADA' : 'LISTA_RESTAURADA';
    this.save(boardId, lists.map((list) => list === current ? next : list));
    this.history.record(boardId, action, verb + ' la lista «' + next.name + '».');
    return true;
  }

  private save(boardId: string, lists: readonly BoardList[]): void {
    this.records.update((records) => new Map(records).set(boardId, lists));
  }
}
