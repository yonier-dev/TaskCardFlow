import type { PoolClient } from 'pg';
import type { Card } from './card-projection.js';

export interface Item {
  id: string;
  checklistId: string;
  description: string;
  completed: boolean;
}

export interface Checklist {
  id: string;
  cardId: string;
  name: string;
  items: Item[];
}

export interface Comment {
  id: string;
  cardId: string;
  authorId: string;
  content: string;
  createdAt: string;
  authorName: string;
}

export interface CardDetail {
  card: Card;
  checklist: Checklist | null;
  comments: Comment[];
}

export async function projectChecklist(
  client: PoolClient,
  cardId: string,
): Promise<Checklist | null> {
  const {
    rows: [checklist],
  } = await client.query<Omit<Checklist, 'items'>>(
    'SELECT id_checklist AS id, id_tarjeta AS "cardId", nombre AS name FROM public.checklists WHERE id_tarjeta = $1',
    [cardId],
  );
  if (!checklist) return null;
  const { rows: items } = await client.query<Item>(
    `SELECT id_item AS id, id_checklist AS "checklistId", descripcion AS description, completado AS completed
     FROM public.items_checklist WHERE id_checklist = $1 ORDER BY posicion, id_item`,
    [checklist.id],
  );
  return { ...checklist, items };
}

export async function projectComments(
  client: PoolClient,
  cardId: string,
): Promise<Comment[]> {
  const { rows } = await client.query<
    Omit<Comment, 'createdAt'> & { createdAt: Date }
  >(
    `SELECT c.id_comentario AS id, c.id_tarjeta AS "cardId", c.id_usuario AS "authorId",
            c.contenido AS content, c.fecha_hora AS "createdAt", u.nombre AS "authorName"
     FROM public.comentarios c JOIN public.usuarios u USING (id_usuario)
     WHERE c.id_tarjeta = $1 ORDER BY c.fecha_hora, c.id_comentario`,
    [cardId],
  );
  return rows.map(({ createdAt, ...comment }) => ({
    ...comment,
    createdAt: createdAt.toISOString(),
  }));
}

export async function projectCardDetail(
  client: PoolClient,
  card: Card,
): Promise<CardDetail> {
  const checklist = await projectChecklist(client, card.id);
  const comments = await projectComments(client, card.id);
  return { card, checklist, comments };
}
