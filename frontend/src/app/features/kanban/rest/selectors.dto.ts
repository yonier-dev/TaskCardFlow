import type { CardPriority } from '../../../models/card';
import type { LabelDetails } from '../../../models/card-collaboration';
import type { KanbanCard } from './kanban.dto';

export interface SelectorsDto {
  readonly assigneeIds: readonly string[];
  readonly labelIds: readonly string[];
  readonly dueDate: string | null;
  readonly priority: CardPriority | null;
}

export function selectorsFromCard(card: KanbanCard): SelectorsDto {
  return {
    assigneeIds: [...card.assigneeIds],
    labelIds: [...card.labelIds],
    dueDate: card.dueAt?.slice(0, 10) ?? null,
    priority: card.priority,
  };
}

function reapplyIds(original: readonly string[], draft: readonly string[], latest: readonly string[]) {
  return [...new Set([
    ...latest.filter((id) => !original.includes(id) || draft.includes(id)),
    ...draft.filter((id) => !original.includes(id)),
  ])].sort();
}

export function reapplySelectors(original: SelectorsDto, draft: SelectorsDto, latest: SelectorsDto): SelectorsDto {
  return {
    assigneeIds: reapplyIds(original.assigneeIds, draft.assigneeIds, latest.assigneeIds),
    labelIds: reapplyIds(original.labelIds, draft.labelIds, latest.labelIds),
    dueDate: draft.dueDate === original.dueDate ? latest.dueDate : draft.dueDate,
    priority: draft.priority === original.priority ? latest.priority : draft.priority,
  };
}

export function labelChanges(original: LabelDetails, current: LabelDetails): Partial<LabelDetails> {
  return {
    ...(original.name === current.name ? {} : { name: current.name }),
    ...(original.color === current.color ? {} : { color: current.color }),
  };
}
