import type { WipDto } from '../../boards/rest/board.dto';
import type { BoardList, ListDetails } from '../../../models/board-list';
import type { Card, CardDetails } from '../../../models/card';
import type { CardComment, Checklist } from '../../../models/card-collaboration';

export interface ListDto {
  id: string;
  boardId: string;
  name: string;
  position: number;
  archived: boolean;
  wipLimit: number | null;
  category: 'TODO' | 'IN_PROGRESS' | 'DONE' | null;
}

export interface CardDto {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  dueAt: string | null;
  position: number;
  archived: boolean;
  priority: Card['priority'];
  assigneeIds: string[];
  labelIds: string[];
  selectorsVersion: string;
}

export interface MoveCardDto {
  sourceId: string;
  destinationId: string;
  beforeId: string | null;
}

export interface MoveResultDto {
  lists: { listId: string; cards: CardDto[]; wip: WipDto }[];
}

export function toMoveResult(dto: MoveResultDto) {
  return { lists: dto.lists.map(({ listId, cards, wip }) => ({
    listId, cards: cards.map(toCard), wip: { ...wip },
  })) };
}

export interface CardDetailDto {
  card: CardDto;
  checklist: { id: string; cardId: string; name: string; items: {
    id: string; checklistId: string; description: string; completed: boolean;
  }[] } | null;
  comments: {
    id: string; cardId: string; authorId: string; authorName: string; content: string; createdAt: string;
  }[];
}

export type KanbanListSummary = BoardList & Readonly<Pick<ListDto, 'category'>>;
export type KanbanCard = Card & Readonly<Pick<CardDto, 'selectorsVersion'>>;
export type KanbanComment = CardComment & Readonly<{ authorName: string }>;
export interface CardDetail {
  readonly card: KanbanCard;
  readonly checklist: Checklist | null;
  readonly comments: readonly KanbanComment[];
}

export function toList(dto: ListDto): KanbanListSummary {
  const { id, boardId, name, position, archived, wipLimit, category } = dto;
  return { id, boardId, name, position, archived, wipLimit, category };
}

export function toCard(dto: CardDto): KanbanCard {
  return { ...dto, assigneeIds: [...dto.assigneeIds], labelIds: [...dto.labelIds] };
}

export function toDetail(dto: CardDetailDto): CardDetail {
  return {
    card: toCard(dto.card),
    checklist: dto.checklist && { ...dto.checklist, items: dto.checklist.items.map((item) => ({ ...item })) },
    comments: dto.comments.map((comment) => ({ ...comment })),
  };
}

export function listChanges(original: ListDetails, edit: ListDetails): Partial<ListDetails> {
  return {
    ...(original.name !== edit.name ? { name: edit.name } : {}),
    ...(original.wipLimit !== edit.wipLimit ? { wipLimit: edit.wipLimit } : {}),
  };
}

export function cardChanges(original: CardDetails, edit: CardDetails): Partial<CardDetails> {
  return {
    ...(original.title !== edit.title ? { title: edit.title } : {}),
    ...(original.description !== edit.description ? { description: edit.description } : {}),
  };
}
