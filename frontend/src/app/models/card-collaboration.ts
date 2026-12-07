export const LABEL_NAME_LIMIT = 80;
export const CHECKLIST_NAME_LIMIT = 120;

export interface LabelDetails {
  readonly name: string;
  readonly color: string;
}

export interface BoardLabel extends LabelDetails {
  readonly id: string;
  readonly boardId: string;
}

export interface ChecklistItem {
  readonly id: string;
  readonly checklistId: string;
  readonly description: string;
  readonly completed: boolean;
}

export interface Checklist {
  readonly id: string;
  readonly cardId: string;
  readonly name: string;
  readonly items: readonly ChecklistItem[];
}

export interface CardComment {
  readonly id: string;
  readonly cardId: string;
  readonly authorId: string;
  readonly content: string;
  readonly createdAt: string;
}
