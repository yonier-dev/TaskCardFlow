import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { Comment } from '../common/card-detail-projection.js';

export interface CardScopeRow {
  id: string;
  boardId: string;
  listId: string;
  listArchived: boolean;
  archived: boolean;
  removed: boolean;
}

const cardScopeQuery = `SELECT c.id_tarjeta AS id, c.id_tablero AS "boardId", c.id_lista AS "listId",
              l.archivada AS "listArchived", c.archivada AS archived, c.eliminada_en IS NOT NULL AS removed
       FROM public.tarjetas c JOIN public.listas l USING (id_lista, id_tablero)`;

@Injectable()
export class CommentsRepository {
  async cardBoardId(client: PoolClient, cardId: string): Promise<string | undefined> {
    const {
      rows: [card],
    } = await client.query<{ id_tablero: string }>(
      'SELECT id_tablero FROM public.tarjetas WHERE id_tarjeta = $1',
      [cardId],
    );
    return card?.id_tablero;
  }

  async locateCard(client: PoolClient, cardId: string): Promise<CardScopeRow | undefined> {
    const {
      rows: [card],
    } = await client.query<CardScopeRow>(`${cardScopeQuery} WHERE c.id_tarjeta = $1`, [cardId]);
    return card;
  }

  async lockCard(client: PoolClient, card: CardScopeRow): Promise<CardScopeRow | undefined> {
    const {
      rows: [locked],
    } = await client.query<CardScopeRow>(
      `${cardScopeQuery}
       WHERE c.id_tarjeta = $1 AND c.id_tablero = $2 AND c.id_lista = $3 FOR UPDATE OF c`,
      [card.id, card.boardId, card.listId],
    );
    return locked;
  }

  async create(
    client: PoolClient,
    cardId: string,
    authorId: string,
    content: string,
  ): Promise<Comment> {
    const {
      rows: [comment],
    } = await client.query<Omit<Comment, 'createdAt'> & { createdAt: Date }>(
      `WITH inserted AS (
         INSERT INTO public.comentarios (id_tarjeta, id_usuario, contenido)
         VALUES ($1, $2, $3)
         RETURNING id_comentario, id_tarjeta, id_usuario, contenido, fecha_hora
       )
       SELECT i.id_comentario AS id, i.id_tarjeta AS "cardId", i.id_usuario AS "authorId",
              i.contenido AS content, i.fecha_hora AS "createdAt", u.nombre AS "authorName"
       FROM inserted i JOIN public.usuarios u ON u.id_usuario = i.id_usuario`,
      [cardId, authorId, content],
    );
    return { ...comment, createdAt: comment.createdAt.toISOString() };
  }
}
