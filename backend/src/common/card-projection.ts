import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';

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

export const activeCardPredicate = 'NOT c.archivada AND c.eliminada_en IS NULL';

export async function projectCards(
  client: PoolClient,
  boardId: string,
  cardId?: string,
): Promise<Card[]> {
  const filterById = cardId === undefined ? '' : ' AND c.id_tarjeta = $2';
  const { rows } = await client.query<CardRow>(
    `WITH active_cards AS (
         SELECT c.id_tarjeta, c.id_lista, c.id_tablero, c.titulo, c.descripcion, c.fecha_creacion,
                c.fecha_actualizacion, c.fecha_vencimiento, c.posicion, c.archivada, c.prioridad, l.posicion AS list_position
         FROM public.tarjetas c JOIN public.listas l USING (id_lista, id_tablero)
         WHERE c.id_tablero = $1 AND NOT l.archivada AND ${activeCardPredicate}${filterById}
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
    cardId === undefined ? [boardId] : [boardId, cardId],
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
