import type { PoolClient } from 'pg';

export interface List {
  id: string;
  boardId: string;
  name: string;
  position: number;
  archived: boolean;
  wipLimit: number | null;
  category: 'TODO' | 'IN_PROGRESS' | 'DONE' | null;
}
export const listFields = `id_lista AS id, id_tablero AS "boardId", nombre AS name,
  posicion AS position, archivada AS archived, limite_wip AS "wipLimit", categoria AS category`;

// The caller must already hold the parent board lock.
export async function lockBoardLists(
  client: PoolClient,
  boardId: string,
  listIds: readonly string[],
): Promise<List[]> {
  const { rows } = await client.query<List>(
    `SELECT ${listFields} FROM public.listas
     WHERE id_tablero = $1 AND id_lista = ANY($2::uuid[]) ORDER BY id_lista FOR UPDATE`,
    [boardId, listIds],
  );
  return rows;
}
