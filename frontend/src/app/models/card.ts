export const CARD_TITLE_MAX_LENGTH = 200;

export interface CardDetails {
  readonly title: string;
  readonly description: string | null;
}

export interface Card extends CardDetails {
  readonly id: string;
  readonly listId: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly dueAt: string | null;
  readonly position: number;
  readonly archived: boolean;
}

// La prioridad se muestra únicamente en las tarjetas de demostración de Figma.
export interface KanbanCard extends Card {
  readonly previewPriority?: 'Alta' | 'Media';
}
