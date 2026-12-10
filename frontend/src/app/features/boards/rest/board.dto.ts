import type { BoardList } from '../../../models/board-list';
import type { BoardMember, BoardRole, BoardSummary, BoardPerson } from '../../../models/board';
import type { Card, CardPriority } from '../../../models/card';
import type { BoardLabel } from '../../../models/card-collaboration';

export interface BoardSummaryDto {
  id: string;
  creatorId: string;
  name: string;
  createdAt: string;
  archived: boolean;
  role: BoardRole;
}

export interface MemberDto {
  id: string;
  boardId: string;
  userId: string;
  role: BoardRole;
  name: string;
  email: string;
  isCreator: boolean;
}

interface ListDto {
  id: string;
  boardId: string;
  name: string;
  position: number;
  archived: boolean;
  wipLimit: number | null;
  category: 'TODO' | 'IN_PROGRESS' | 'DONE' | null;
}

interface CardDto {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  dueAt: string | null;
  position: number;
  archived: boolean;
  priority: CardPriority | null;
  assigneeIds: string[];
  labelIds: string[];
  selectorsVersion: string;
}

export interface WipDto {
  listId: string;
  limit: number | null;
  activeCount: number;
  available: number | null;
  full: boolean;
}

export interface KanbanDto {
  board: BoardSummaryDto;
  lists: ListDto[];
  cards: CardDto[];
  people: { id: string; userId: string; name: string }[];
  labels: { id: string; boardId: string; name: string; color: string }[];
  wip: WipDto[];
}

interface KanbanList extends BoardList {
  readonly category: ListDto['category'];
  readonly cards: readonly (Card & Pick<CardDto, 'selectorsVersion'>)[];
  readonly wip: Readonly<WipDto> | undefined;
}

export interface BoardContext {
  readonly board: BoardSummary;
  readonly lists: readonly KanbanList[];
  readonly people: readonly BoardPerson[];
  readonly labels: readonly BoardLabel[];
}

export function toBoard({ id, creatorId, name, createdAt, archived, role }: BoardSummaryDto): BoardSummary {
  return { id, creatorId, name, createdAt, archived, role };
}

export function toMember({ id, boardId, userId, role, name, email, isCreator }: MemberDto): BoardMember {
  return { id, boardId, userId, role, name, email, isCreator };
}

export function toBoardContext(dto: KanbanDto): BoardContext {
  const cards = new Map<string, CardDto[]>();
  for (const card of dto.cards) {
    const group = cards.get(card.listId);
    if (group) group.push(card);
    else cards.set(card.listId, [card]);
  }
  const wip = new Map(dto.wip.map((entry) => [entry.listId, entry]));
  return {
    board: toBoard(dto.board),
    lists: dto.lists.map((list) => ({ ...list, cards: cards.get(list.id) ?? [], wip: wip.get(list.id) })),
    people: dto.people.map(({ id, userId, name }) => ({ id, userId, name })),
    labels: dto.labels.map(({ id, boardId, name, color }) => ({ id, boardId, name, color })),
  };
}
