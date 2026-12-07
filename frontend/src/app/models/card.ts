export const CARD_TITLE_MAX_LENGTH = 200;

export const CARD_PRIORITIES = ['Baja', 'Media', 'Alta'] as const;
export type CardPriority = typeof CARD_PRIORITIES[number];

export interface CardDetails {
  readonly title: string;
  readonly description: string | null;
}

export interface CardSelectors {
  readonly labelIds?: readonly string[];
  readonly assigneeIds: readonly string[];
  readonly dueDate: string;
  readonly priority: CardPriority | null;
}

export interface Card extends CardDetails {
  readonly labelIds: readonly string[];
  readonly id: string;
  readonly listId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly dueAt: string | null;
  readonly position: number;
  readonly archived: boolean;
  readonly priority: CardPriority | null;
  readonly assigneeIds: readonly string[];
}

const dateFormat = new Intl.DateTimeFormat('es', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
});

export function formatCardDueDate(instant: string): string {
  return dateFormat.format(new Date(instant));
}
