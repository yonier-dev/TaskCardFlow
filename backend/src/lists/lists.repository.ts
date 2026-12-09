import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { listFields, type List } from '../common/list-projection.js';
import type { CreateListDto, EditListDto } from './lists.dto.js';

@Injectable()
export class ListsRepository {
  async boardId(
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

  async nextPosition(client: PoolClient, boardId: string): Promise<number> {
    const {
      rows: [row],
    } = await client.query<{ maximum: number | null }>(
      'SELECT max(posicion) AS maximum FROM public.listas WHERE id_tablero = $1',
      [boardId],
    );
    return (row.maximum ?? -1) + 1;
  }

  async create(
    client: PoolClient,
    boardId: string,
    position: number,
    input: CreateListDto,
  ): Promise<List> {
    const {
      rows: [list],
    } = await client.query<List>(
      `INSERT INTO public.listas (id_tablero, nombre, posicion, limite_wip)
       VALUES ($1, $2, $3, $4) RETURNING ${listFields}`,
      [boardId, input.name, position, input.wipLimit],
    );
    return list;
  }

  async edit(
    client: PoolClient,
    list: List,
    change: EditListDto,
  ): Promise<List> {
    const values: (string | number | null)[] = [list.boardId, list.id];
    const columns: string[] = [];
    if (change.name !== undefined)
      columns.push('nombre = $' + values.push(change.name));
    if (change.wipLimit !== undefined)
      columns.push('limite_wip = $' + values.push(change.wipLimit));
    const {
      rows: [updated],
    } = await client.query<List>(
      `UPDATE public.listas SET ${columns.join(', ')}
       WHERE id_tablero = $1 AND id_lista = $2 RETURNING ${listFields}`,
      values,
    );
    return updated;
  }

  async archive(
    client: PoolClient,
    list: List,
    archived: boolean,
  ): Promise<List> {
    const {
      rows: [updated],
    } = await client.query<List>(
      `UPDATE public.listas SET archivada = $3
       WHERE id_tablero = $1 AND id_lista = $2 RETURNING ${listFields}`,
      [list.boardId, list.id, archived],
    );
    return updated;
  }
}
