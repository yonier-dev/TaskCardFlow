import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { BoardSummary } from './board-access.js';
import { projectCards, type Card } from './card-projection.js';
export {
  selectorsVersion,
  type Card,
  type Priority,
} from './card-projection.js';
import { listFields, type List } from './list-projection.js';
export type { List } from './list-projection.js';

export interface Person {
  id: string;
  userId: string;
  name: string;
}
export const labelFields =
  'id_etiqueta AS id, id_tablero AS "boardId", nombre AS name, upper(color) AS color';

export interface Label {
  id: string;
  boardId: string;
  name: string;
  color: string;
}
export interface Wip {
  listId: string;
  limit: number | null;
  activeCount: number;
  available: number | null;
  full: boolean;
}

export interface Kanban {
  board: BoardSummary;
  lists: List[];
  cards: Card[];
  people: Person[];
  labels: Label[];
  wip: Wip[];
}

export function listWip(
  list: Pick<List, 'id' | 'wipLimit'>,
  activeCount: number,
): Wip {
  const limit = list.wipLimit;
  return {
    listId: list.id,
    limit,
    activeCount,
    available: limit === null ? null : Math.max(0, limit - activeCount),
    full: limit !== null && activeCount >= limit,
  };
}

@Injectable()
export class KanbanProjection {
  async lists(
    client: PoolClient,
    boardId: string,
    archived = false,
  ): Promise<List[]> {
    const { rows } = await client.query<List>(
      `SELECT ${listFields} FROM public.listas
       WHERE id_tablero = $1 AND archivada = $2 ORDER BY posicion, id_lista`,
      [boardId, archived],
    );
    return rows;
  }

  cards(client: PoolClient, boardId: string): Promise<Card[]> {
    return projectCards(client, boardId);
  }

  async people(client: PoolClient, boardId: string): Promise<Person[]> {
    const { rows } = await client.query<Person>(
      `SELECT m.id_miembro AS id, m.id_usuario AS "userId", u.nombre AS name
       FROM public.miembros_tablero m JOIN public.usuarios u USING (id_usuario)
       WHERE m.id_tablero = $1 ORDER BY m.fecha_ingreso, m.id_miembro`,
      [boardId],
    );
    return rows;
  }

  async labels(client: PoolClient, boardId: string): Promise<Label[]> {
    const { rows } = await client.query<Label>(
      `SELECT ${labelFields}
       FROM public.etiquetas WHERE id_tablero = $1 ORDER BY id_etiqueta`,
      [boardId],
    );
    return rows;
  }

  async snapshot(client: PoolClient, board: BoardSummary): Promise<Kanban> {
    const lists = await this.lists(client, board.id);
    const cards = await this.cards(client, board.id);
    const people = await this.people(client, board.id);
    const labels = await this.labels(client, board.id);
    const counts = new Map<string, number>();
    for (const card of cards)
      counts.set(card.listId, (counts.get(card.listId) ?? 0) + 1);
    return {
      board,
      lists,
      cards,
      people,
      labels,
      wip: lists.map((list) => listWip(list, counts.get(list.id) ?? 0)),
    };
  }
}
