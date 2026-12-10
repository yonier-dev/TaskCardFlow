import { ApiError } from '../auth/auth-http.js';

export type BoardRole = 'ADMIN' | 'MIEMBRO' | 'OBSERVADOR';
export interface BoardSummary {
  id: string;
  creatorId: string;
  name: string;
  createdAt: string;
  archived: boolean;
  role: BoardRole;
}

export interface BoardRow {
  id_tablero: string;
  id_creador: string;
  nombre: string;
  fecha_creacion: Date;
  archivado: boolean;
}

export const missingBoard = () =>
  new ApiError(404, 'NOT_FOUND', 'Recurso no encontrado');

export interface BoardScope {
  board: BoardRow;
  role: BoardRole;
}

export interface BoardPolicy {
  roles: readonly BoardRole[];
  activeOnly: boolean;
}

export function authorizeBoard(
  scope: BoardScope | undefined,
  policy: BoardPolicy,
): BoardScope {
  if (!scope) throw missingBoard();
  if (!policy.roles.includes(scope.role))
    throw new ApiError(403, 'FORBIDDEN', 'Operación no permitida');
  if (policy.activeOnly && scope.board.archivado) {
    throw new ApiError(409, 'ARCHIVED', 'El tablero está archivado');
  }
  return scope;
}

export function boardSummary({ board, role }: BoardScope): BoardSummary {
  return {
    id: board.id_tablero,
    creatorId: board.id_creador,
    name: board.nombre,
    createdAt: board.fecha_creacion.toISOString(),
    archived: board.archivado,
    role,
  };
}
