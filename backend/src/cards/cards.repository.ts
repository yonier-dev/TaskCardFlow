import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { activeCardPredicate } from '../common/card-projection.js';
import type { CreateCardDto, EditCardDto } from './cards.dto.js';

export interface CardScopeRow {
  id: string;
  boardId: string;
  listId: string;
  listArchived: boolean;
  archived: boolean;
  removed: boolean;
  title: string;
  description: string | null;
}

const scopeQuery = `SELECT c.id_tarjeta AS id, c.id_tablero AS "boardId", c.id_lista AS "listId", l.archivada AS "listArchived",
              c.archivada AS archived, c.eliminada_en IS NOT NULL AS removed, c.titulo AS title, c.descripcion AS description
       FROM public.tarjetas c JOIN public.listas l USING (id_lista, id_tablero)`;

@Injectable()
export class CardsRepository {
  async listBoardId(
    client: PoolClient,
    listId: string,
  ): Promise<string | undefined> {
    const {
      rows: [list],
    } = await client.query<{ id_tablero: string }>(
      'SELECT id_tablero FROM public.listas WHERE id_lista = $1',
      [listId],
    );
    return list?.id_tablero;
  }

  async boardId(
    client: PoolClient,
    cardId: string,
  ): Promise<string | undefined> {
    const {
      rows: [card],
    } = await client.query<{ id_tablero: string }>(
      'SELECT id_tablero FROM public.tarjetas WHERE id_tarjeta = $1',
      [cardId],
    );
    return card?.id_tablero;
  }

  async locate(
    client: PoolClient,
    cardId: string,
  ): Promise<CardScopeRow | undefined> {
    const {
      rows: [card],
    } = await client.query<CardScopeRow>(
      `${scopeQuery} WHERE c.id_tarjeta = $1`,
      [cardId],
    );
    return card;
  }

  async lockCard(
    client: PoolClient,
    card: CardScopeRow,
  ): Promise<CardScopeRow | undefined> {
    const {
      rows: [locked],
    } = await client.query<CardScopeRow>(
      `${scopeQuery}
       WHERE c.id_tarjeta = $1 AND c.id_tablero = $2 AND c.id_lista = $3 FOR UPDATE OF c`,
      [card.id, card.boardId, card.listId],
    );
    return locked;
  }

  async occupancy(client: PoolClient, boardId: string, listId: string) {
    const {
      rows: [row],
    } = await client.query<{ active: string; max_position: number | null }>(
      `SELECT count(*) FILTER (WHERE ${activeCardPredicate}) AS active, max(c.posicion_ocupada) AS max_position
       FROM public.tarjetas c WHERE c.id_tablero = $1 AND c.id_lista = $2`,
      [boardId, listId],
    );
    return {
      activeCount: Number(row.active),
      nextPosition: (row.max_position ?? -1) + 1,
    };
  }

  async create(
    client: PoolClient,
    boardId: string,
    listId: string,
    position: number,
    input: CreateCardDto,
  ): Promise<string> {
    const {
      rows: [card],
    } = await client.query<{ id_tarjeta: string }>(
      `INSERT INTO public.tarjetas (id_tablero, id_lista, posicion, titulo, descripcion)
       VALUES ($1, $2, $3, $4, $5) RETURNING id_tarjeta`,
      [boardId, listId, position, input.title, input.description],
    );
    return card.id_tarjeta;
  }

  async edit(
    client: PoolClient,
    card: CardScopeRow,
    change: EditCardDto,
  ): Promise<void> {
    const values: (string | null)[] = [card.id, card.boardId, card.listId];
    const columns: string[] = [];
    if (change.title !== undefined)
      columns.push('titulo = $' + values.push(change.title));
    if (change.description !== undefined)
      columns.push('descripcion = $' + values.push(change.description));
    await client.query(
      `UPDATE public.tarjetas SET ${columns.join(', ')}
       WHERE id_tarjeta = $1 AND id_tablero = $2 AND id_lista = $3`,
      values,
    );
  }

  async remove(client: PoolClient, card: CardScopeRow): Promise<void> {
    await client.query(
      `UPDATE public.tarjetas SET eliminada_en = statement_timestamp()
       WHERE id_tarjeta = $1 AND id_tablero = $2 AND id_lista = $3`,
      [card.id, card.boardId, card.listId],
    );
  }
}
