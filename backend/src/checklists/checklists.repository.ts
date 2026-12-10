import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { Checklist, Item } from '../common/card-detail-projection.js';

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

export interface ChecklistScopeRow {
  id: string;
  cardId: string;
  boardId: string;
  listId: string;
  listArchived: boolean;
  cardArchived: boolean;
  cardRemoved: boolean;
  name: string;
}

const checklistScopeQuery = `SELECT k.id_checklist AS id, k.id_tarjeta AS "cardId", c.id_tablero AS "boardId",
              c.id_lista AS "listId", l.archivada AS "listArchived", c.archivada AS "cardArchived",
              c.eliminada_en IS NOT NULL AS "cardRemoved", k.nombre AS name
       FROM public.checklists k
       JOIN public.tarjetas c USING (id_tarjeta)
       JOIN public.listas l ON l.id_lista = c.id_lista AND l.id_tablero = c.id_tablero`;

export interface ItemScopeRow {
  id: string;
  checklistId: string;
  cardId: string;
  boardId: string;
  listId: string;
  listArchived: boolean;
  cardArchived: boolean;
  cardRemoved: boolean;
  description: string;
  completed: boolean;
}

const itemScopeQuery = `SELECT i.id_item AS id, i.id_checklist AS "checklistId", c.id_tarjeta AS "cardId",
              c.id_tablero AS "boardId", c.id_lista AS "listId", l.archivada AS "listArchived",
              c.archivada AS "cardArchived", c.eliminada_en IS NOT NULL AS "cardRemoved",
              i.descripcion AS description, i.completado AS completed
       FROM public.items_checklist i
       JOIN public.checklists k USING (id_checklist)
       JOIN public.tarjetas c USING (id_tarjeta)
       JOIN public.listas l ON l.id_lista = c.id_lista AND l.id_tablero = c.id_tablero`;

@Injectable()
export class ChecklistsRepository {
  async cardBoardId(client: PoolClient, cardId: string): Promise<string | undefined> {
    const {
      rows: [card],
    } = await client.query<{ id_tablero: string }>(
      'SELECT id_tablero FROM public.tarjetas WHERE id_tarjeta = $1',
      [cardId],
    );
    return card?.id_tablero;
  }

  async checklistBoardId(client: PoolClient, checklistId: string): Promise<string | undefined> {
    const {
      rows: [row],
    } = await client.query<{ id_tablero: string }>(
      `SELECT c.id_tablero
       FROM public.checklists k
       JOIN public.tarjetas c USING (id_tarjeta)
       WHERE k.id_checklist = $1`,
      [checklistId],
    );
    return row?.id_tablero;
  }

  async itemBoardId(client: PoolClient, itemId: string): Promise<string | undefined> {
    const {
      rows: [row],
    } = await client.query<{ id_tablero: string }>(
      `SELECT c.id_tablero
       FROM public.items_checklist i
       JOIN public.checklists k USING (id_checklist)
       JOIN public.tarjetas c USING (id_tarjeta)
       WHERE i.id_item = $1`,
      [itemId],
    );
    return row?.id_tablero;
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

  async findChecklistByCard(client: PoolClient, cardId: string): Promise<{ id: string } | undefined> {
    const {
      rows: [row],
    } = await client.query<{ id: string }>(
      'SELECT id_checklist AS id FROM public.checklists WHERE id_tarjeta = $1 FOR UPDATE',
      [cardId],
    );
    return row;
  }

  async createChecklist(client: PoolClient, cardId: string, name: string): Promise<string> {
    const {
      rows: [row],
    } = await client.query<{ id_checklist: string }>(
      'INSERT INTO public.checklists (id_tarjeta, nombre) VALUES ($1, $2) RETURNING id_checklist',
      [cardId, name],
    );
    return row.id_checklist;
  }

  async locateChecklist(client: PoolClient, checklistId: string): Promise<ChecklistScopeRow | undefined> {
    const {
      rows: [row],
    } = await client.query<ChecklistScopeRow>(`${checklistScopeQuery} WHERE k.id_checklist = $1`, [checklistId]);
    return row;
  }

  async lockChecklist(
    client: PoolClient,
    checklist: ChecklistScopeRow,
  ): Promise<ChecklistScopeRow | undefined> {
    const {
      rows: [row],
    } = await client.query<ChecklistScopeRow>(
      `${checklistScopeQuery}
       WHERE k.id_checklist = $1 AND k.id_tarjeta = $2 FOR UPDATE OF k`,
      [checklist.id, checklist.cardId],
    );
    return row;
  }

  async renameChecklist(client: PoolClient, checklistId: string, name: string): Promise<void> {
    await client.query('UPDATE public.checklists SET nombre = $2 WHERE id_checklist = $1', [checklistId, name]);
  }

  async deleteChecklist(client: PoolClient, checklistId: string): Promise<void> {
    await client.query('DELETE FROM public.checklists WHERE id_checklist = $1', [checklistId]);
  }

  async nextItemPosition(client: PoolClient, checklistId: string): Promise<number> {
    const {
      rows: [row],
    } = await client.query<{ maximum: number | null }>(
      'SELECT max(posicion) AS maximum FROM public.items_checklist WHERE id_checklist = $1',
      [checklistId],
    );
    return (row.maximum ?? -1) + 1;
  }

  async createItem(
    client: PoolClient,
    checklistId: string,
    description: string,
    position: number,
  ): Promise<Item> {
    const {
      rows: [item],
    } = await client.query<Item>(
      `INSERT INTO public.items_checklist (id_checklist, descripcion, posicion, completado)
       VALUES ($1, $2, $3, false)
       RETURNING id_item AS id, id_checklist AS "checklistId", descripcion AS description, completado AS completed`,
      [checklistId, description, position],
    );
    return item;
  }

  async locateItem(client: PoolClient, itemId: string): Promise<ItemScopeRow | undefined> {
    const {
      rows: [row],
    } = await client.query<ItemScopeRow>(`${itemScopeQuery} WHERE i.id_item = $1`, [itemId]);
    return row;
  }

  async lockItem(client: PoolClient, item: ItemScopeRow): Promise<ItemScopeRow | undefined> {
    const {
      rows: [row],
    } = await client.query<ItemScopeRow>(
      `${itemScopeQuery}
       WHERE i.id_item = $1 AND i.id_checklist = $2 FOR UPDATE OF i`,
      [item.id, item.checklistId],
    );
    return row;
  }

  async editItemDescription(client: PoolClient, itemId: string, description: string): Promise<void> {
    await client.query('UPDATE public.items_checklist SET descripcion = $2 WHERE id_item = $1', [itemId, description]);
  }

  async setItemCompleted(client: PoolClient, itemId: string, completed: boolean): Promise<void> {
    await client.query('UPDATE public.items_checklist SET completado = $2 WHERE id_item = $1', [itemId, completed]);
  }

  async deleteItem(client: PoolClient, itemId: string): Promise<void> {
    await client.query('DELETE FROM public.items_checklist WHERE id_item = $1', [itemId]);
  }

  async getChecklist(client: PoolClient, checklistId: string): Promise<Checklist | null> {
    const {
      rows: [checklist],
    } = await client.query<Omit<Checklist, 'items'>>(
      'SELECT id_checklist AS id, id_tarjeta AS "cardId", nombre AS name FROM public.checklists WHERE id_checklist = $1',
      [checklistId],
    );
    if (!checklist) return null;
    const { rows: items } = await client.query<Item>(
      `SELECT id_item AS id, id_checklist AS "checklistId", descripcion AS description, completado AS completed
       FROM public.items_checklist WHERE id_checklist = $1 ORDER BY posicion, id_item`,
      [checklist.id],
    );
    return { ...checklist, items };
  }
}
