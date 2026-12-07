export const LIST_NAME_MAX_LENGTH = 120;
export const MAX_WIP_LIMIT = 2_147_483_647;

export interface ListDetails {
  readonly name: string;
  readonly wipLimit: number | null;
}

export interface BoardList extends ListDetails {
  readonly id: string;
  readonly boardId: string;
  readonly position: number;
  readonly archived: boolean;
}

export function isValidWip(limit: number | null): boolean {
  return limit === null || (Number.isInteger(limit) && limit >= 1 && limit <= MAX_WIP_LIMIT);
}
