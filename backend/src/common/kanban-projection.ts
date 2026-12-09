import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { BoardSummary } from './board-access.js';

export interface List {
  id: string;
  boardId: string;
  name: string;
  position: number;
  archived: boolean;
  wipLimit: number | null;
  category: 'TODO' | 'IN_PROGRESS' | 'DONE' | null;
}
export interface Person {
  id: string;
  userId: string;
  name: string;
}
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

const priorities = { BAJA: 'Baja', MEDIA: 'Media', ALTA: 'Alta' } as const;
export type Priority = (typeof priorities)[keyof typeof priorities];

export interface Card {
  id: string;
  listId: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  dueAt: string | null;
  position: number;
  archived: boolean;
  priority: Priority | null;
  assigneeIds: string[];
  labelIds: string[];
  selectorsVersion: string;
}

export interface Kanban {
  board: BoardSummary;
  lists: List[];
  cards: Card[];
  people: Person[];
  labels: Label[];
  wip: Wip[];
}

interface CardRow extends Omit<
  Card,
  'createdAt' | 'updatedAt' | 'dueAt' | 'priority' | 'selectorsVersion'
> {
  createdAt: Date;
  updatedAt: Date;
  dueDate: string | null;
  priority: keyof typeof priorities | null;
}

function canonicalIds(ids: readonly string[]): string[] {
  return [...new Set(ids.map((id) => id.toLowerCase()))].sort();
}

export function selectorsVersion(
  cardId: string,
  assigneeIds: readonly string[],
  labelIds: readonly string[],
  dueDate: string | null,
  priority: Priority | null,
): string {
  const input = [
    cardId.toLowerCase(),
    canonicalIds(assigneeIds),
    canonicalIds(labelIds),
    dueDate,
    priority,
  ];
  return createHash('sha256')
    .update(JSON.stringify(input), 'utf8')
    .digest('hex');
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
  async lists(client: PoolClient, boardId: string): Promise<List[]> {
    const { rows } = await client.query<List>(
      `SELECT id_lista AS id, id_tablero AS "boardId", nombre AS name, posicion AS position,
              archivada AS archived, limite_wip AS "wipLimit", categoria AS category
       FROM public.listas WHERE id_tablero = $1 AND NOT archivada ORDER BY posicion, id_lista`,
      [boardId],
    );
    return rows;
  }

  async cards(client: PoolClient, boardId: string): Promise<Card[]> {
    const { rows } = await client.query<CardRow>(
      `WITH active_cards AS (
         SELECT c.id_tarjeta, c.id_lista, c.id_tablero, c.titulo, c.descripcion, c.fecha_creacion,
                c.fecha_actualizacion, c.fecha_vencimiento, c.posicion, c.archivada, c.prioridad, l.posicion AS list_position
         FROM public.tarjetas c JOIN public.listas l USING (id_lista, id_tablero)
         WHERE c.id_tablero = $1 AND NOT l.archivada AND NOT c.archivada AND c.eliminada_en IS NULL
       ), assignees AS (
         SELECT a.id_tarjeta, array_agg(a.id_miembro ORDER BY a.id_miembro) AS ids
         FROM public.asignaciones a JOIN active_cards c USING (id_tarjeta, id_tablero)
         GROUP BY a.id_tarjeta
       ), labels AS (
         SELECT e.id_tarjeta, array_agg(e.id_etiqueta ORDER BY e.id_etiqueta) AS ids
         FROM public.tarjetas_etiquetas e JOIN active_cards c USING (id_tarjeta, id_tablero)
         GROUP BY e.id_tarjeta
       )
       SELECT c.id_tarjeta AS id, c.id_lista AS "listId", c.titulo AS title, c.descripcion AS description,
              c.fecha_creacion AS "createdAt", c.fecha_actualizacion AS "updatedAt",
              to_char(c.fecha_vencimiento, 'YYYY-MM-DD') AS "dueDate", c.posicion AS position,
              c.archivada AS archived, c.prioridad AS priority,
              coalesce(a.ids, '{}'::uuid[]) AS "assigneeIds", coalesce(e.ids, '{}'::uuid[]) AS "labelIds"
       FROM active_cards c LEFT JOIN assignees a USING (id_tarjeta) LEFT JOIN labels e USING (id_tarjeta)
       ORDER BY c.list_position, c.id_lista, c.posicion, c.id_tarjeta`,
      [boardId],
    );
    return rows.map(
      ({ createdAt, updatedAt, dueDate, priority: rawPriority, ...card }) => {
        const priority = rawPriority === null ? null : priorities[rawPriority];
        return {
          ...card,
          priority,
          createdAt: createdAt.toISOString(),
          updatedAt: updatedAt.toISOString(),
          dueAt: dueDate === null ? null : dueDate + 'T00:00:00.000Z',
          selectorsVersion: selectorsVersion(
            card.id,
            card.assigneeIds,
            card.labelIds,
            dueDate,
            priority,
          ),
        };
      },
    );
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
      `SELECT id_etiqueta AS id, id_tablero AS "boardId", nombre AS name, upper(color) AS color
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
