export const BOARD_NAME_MAX_LENGTH = 120;

export const BOARD_ROLES = ['ADMIN', 'MIEMBRO', 'OBSERVADOR'] as const;
export type BoardRole = typeof BOARD_ROLES[number];

export const BOARD_ROLE_LABELS: Record<BoardRole, string> = {
  ADMIN: 'Administrador',
  MIEMBRO: 'Miembro',
  OBSERVADOR: 'Observador',
};

export interface Board {
  readonly id: string;
  readonly creatorId: string;
  readonly name: string;
  readonly createdAt: string;
  readonly archived: boolean;
}

export interface BoardMembership {
  readonly id: string;
  readonly boardId: string;
  readonly userId: string;
  readonly role: BoardRole;
}

export interface BoardMember extends BoardMembership {
  readonly name: string;
  readonly email: string;
  readonly isCreator: boolean;
}

export type BoardPerson = Pick<BoardMember, 'id' | 'userId' | 'name'>;

export interface BoardSummary extends Board {
  readonly role: BoardRole;
}
