import type { BoardMember, BoardRole, BoardSummary, BoardPerson } from '../../../models/board';
import type { BoardLabel } from '../../../models/card-collaboration';
import { CardDto, KanbanCard, KanbanListSummary, ListDto, toCard, toList } from '../../kanban/rest/kanban.dto';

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

export interface BoardActivityDto {
  id: string;
  boardId: string;
  cardId: string | null;
  actorId: string;
  actorName: string | null;
  action: string;
  detail: string;
  createdAt: string;
}

export interface BoardMetricsDto {
  total: number;
  rows: { id: string; name: string; count: number; relative: number }[];
  completed: null;
  inProgress: null;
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

interface KanbanList extends KanbanListSummary {
  readonly cards: readonly KanbanCard[];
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
  const cards = new Map<string, KanbanCard[]>();
  for (const card of dto.cards) {
    const group = cards.get(card.listId);
    if (group) group.push(toCard(card));
    else cards.set(card.listId, [toCard(card)]);
  }
  const wip = new Map(dto.wip.map((entry) => [entry.listId, entry]));
  return {
    board: toBoard(dto.board),
    lists: dto.lists.map((list) => ({ ...toList(list), cards: cards.get(list.id) ?? [], wip: wip.get(list.id) })),
    people: dto.people.map(({ id, userId, name }) => ({ id, userId, name })),
    labels: dto.labels.map(({ id, boardId, name, color }) => ({ id, boardId, name, color })),
  };
}
