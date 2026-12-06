import { computed, inject, Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { BOARD_NAME_MAX_LENGTH, BOARD_ROLES, Board, BoardMember, BoardMembership, BoardPerson, BoardRole, BoardSummary } from '../models/board';
import { AuthMock } from './auth.mock';

interface BoardRecord {
  readonly board: Board;
  readonly members: readonly BoardMembership[];
}

export type MembershipResult = 'success' | 'forbidden' | 'unknownUser' | 'duplicate'
  | 'creator' | 'notFound' | 'invalidRole';

@Injectable({ providedIn: 'root' })
export class BoardsMock {
  private readonly auth = inject(AuthMock);
  private readonly records = signal<readonly BoardRecord[]>([]);
  private readonly memberRemoved = new Subject<BoardMembership>();
  readonly memberRemoved$ = this.memberRemoved.asObservable();

  readonly boards = computed<readonly BoardSummary[]>(() => {
    const user = this.auth.user();
    if (!user) return [];

    return this.records().flatMap(({ board, members }) => {
      const membership = members.find((member) => member.userId === user.id);
      return membership ? [{ ...board, role: membership.role }] : [];
    });
  });

  activeBoard(id: string): BoardSummary | undefined {
    return this.boards().find((board) => board.id === id && !board.archived);
  }

  membersFor(id: string): readonly BoardMember[] {
    const record = this.manageableActiveBoard(id);
    if (!record) return [];

    return record.members.flatMap((membership) => {
      const user = this.auth.registeredUserById(membership.userId);
      return user ? [{
        ...membership,
        name: user.name,
        email: user.email,
        isCreator: record.board.creatorId === user.id,
      }] : [];
    });
  }

  peopleForCards(boardId: string): readonly BoardPerson[] {
    if (!this.activeBoard(boardId)) return [];

    const record = this.records().find(({ board }) => board.id === boardId);
    return (record?.members ?? []).flatMap(({ id, userId }) => {
      const user = this.auth.registeredUserById(userId);
      return user ? [{ id, userId, name: user.name }] : [];
    });
  }

  addMember(boardId: string, email: string, role: BoardRole): MembershipResult {
    const record = this.manageableActiveBoard(boardId);
    if (!record) return 'forbidden';
    if (!BOARD_ROLES.includes(role)) return 'invalidRole';

    const user = this.auth.registeredUserByEmail(email);
    if (!user) return 'unknownUser';
    if (record.members.some((member) => member.userId === user.id)) return 'duplicate';

    const membership: BoardMembership = { id: crypto.randomUUID(), boardId, userId: user.id, role };
    this.updateRecord(record, { ...record, members: [...record.members, membership] });
    return 'success';
  }

  changeMemberRole(boardId: string, userId: string, role: BoardRole): MembershipResult {
    const record = this.manageableActiveBoard(boardId);
    if (!record) return 'forbidden';
    if (!BOARD_ROLES.includes(role)) return 'invalidRole';
    if (userId === record.board.creatorId) return 'creator';
    if (!record.members.some((member) => member.userId === userId)) return 'notFound';

    const members = record.members.map((member) => member.userId === userId ? { ...member, role } : member);
    this.updateRecord(record, { ...record, members });
    return 'success';
  }

  removeMember(boardId: string, userId: string): MembershipResult {
    const record = this.manageableActiveBoard(boardId);
    if (!record) return 'forbidden';
    if (userId === record.board.creatorId) return 'creator';

    const removed = record.members.find((member) => member.userId === userId);
    if (!removed) return 'notFound';

    const members = record.members.filter((member) => member !== removed);
    this.updateRecord(record, { ...record, members });
    this.memberRemoved.next(removed);
    return 'success';
  }

  create(name: string): Board | null {
    const user = this.auth.user();
    const trimmed = name.trim();
    if (!user || !trimmed || trimmed.length > BOARD_NAME_MAX_LENGTH) return null;

    const board: Board = {
      id: crypto.randomUUID(),
      creatorId: user.id,
      name: trimmed,
      createdAt: new Date().toISOString(),
      archived: false,
    };
    const membership: BoardMembership = { id: crypto.randomUUID(), boardId: board.id, userId: user.id, role: 'ADMIN' };
    this.records.update((records) => [...records, { board, members: [membership] }]);
    return board;
  }

  rename(id: string, name: string): boolean {
    const record = this.manageableBoard(id);
    const trimmed = name.trim();
    if (!record || record.board.archived || !trimmed || trimmed.length > BOARD_NAME_MAX_LENGTH) {
      return false;
    }

    this.updateBoard(record, { ...record.board, name: trimmed });
    return true;
  }

  setArchived(id: string, archived: boolean): boolean {
    const record = this.manageableBoard(id);
    if (!record || record.board.archived === archived) return false;

    this.updateBoard(record, { ...record.board, archived });
    return true;
  }

  private manageableBoard(id: string): BoardRecord | undefined {
    const user = this.auth.user();
    if (!user) return undefined;

    return this.records().find(({ board, members }) =>
      board.id === id && members.some((member) => member.userId === user.id && member.role === 'ADMIN'),
    );
  }

  private manageableActiveBoard(id: string): BoardRecord | undefined {
    const record = this.manageableBoard(id);
    return record?.board.archived ? undefined : record;
  }

  private updateBoard(record: BoardRecord, board: Board): void {
    this.updateRecord(record, { ...record, board });
  }

  private updateRecord(record: BoardRecord, replacement: BoardRecord): void {
    this.records.update((records) => records.map((entry) => entry === record ? replacement : entry));
  }
}
