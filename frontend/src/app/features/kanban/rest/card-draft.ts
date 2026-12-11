import type { Checklist } from '../../../models/card-collaboration';
import { checklistChanged } from './checklist-draft';
import type { CardDetails } from '../../../models/card';
import { cardChanges, type CardDetail } from './kanban.dto';
import {
  selectorsFromCard,
  type SelectorsDto,
} from './selectors.dto';

export interface CardDraft {
  readonly cardId: string;
  readonly revision: string;
  readonly details: CardDetails;
  readonly selectors: SelectorsDto;
  readonly checklist: Checklist | null;
  readonly comments: readonly string[];
}

export function createCardDraft(detail: CardDetail): CardDraft {
  return {
    cardId: detail.card.id,
    revision: detail.card.selectorsVersion,
    details: {
      title: detail.card.title,
      description: detail.card.description,
    },
    selectors: selectorsFromCard(detail.card),
    checklist: detail.checklist
      ? {
          ...detail.checklist,
          items: detail.checklist.items.map(item => ({ ...item })),
        }
      : null,
    comments: [],
  };
}

function sameIds(
  left: readonly string[],
  right: readonly string[],
): boolean {
  const a = new Set(left);
  const b = new Set(right);

  return a.size === b.size
    && [...a].every(id => b.has(id));
}

export function selectorsChanged(
  original: SelectorsDto,
  current: SelectorsDto,
): boolean {
  return !sameIds(original.assigneeIds, current.assigneeIds)
    || !sameIds(original.labelIds, current.labelIds)
    || original.priority !== current.priority
    || original.dueDate !== current.dueDate;
}

export function draftChanges(
  original: CardDraft,
  current: CardDraft,
) {
  if (original.cardId !== current.cardId) {
    throw new Error('Los borradores pertenecen a tarjetas diferentes.');
  }

  const details = cardChanges(
    original.details,
    current.details,
  );

  const selectors = selectorsChanged(
    original.selectors,
    current.selectors,
  );

  const checklist = checklistChanged(
    original.checklist,
    current.checklist,
  );

  const comments = current.comments.length > 0;

  return {
    details,
    selectors,
    checklist,
    comments,
    dirty: Object.keys(details).length > 0
      || selectors || checklist || comments,
  };
}
