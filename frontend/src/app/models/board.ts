export const BOARD_NAME_MAX_LENGTH = 120;

export type BoardRole = 'ADMIN' | 'MIEMBRO' | 'OBSERVADOR';

export interface Board {
  readonly id: string;
  readonly creatorId: string;
  readonly name: string;
  readonly createdAt: string;
  readonly archived: boolean;
}

export interface BoardMembership {
  readonly boardId: string;
  readonly userId: string;
  readonly role: BoardRole;
}

export interface BoardSummary extends Board {
  readonly role: BoardRole;
}
