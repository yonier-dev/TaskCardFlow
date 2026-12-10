import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type {
  BoardRole,
  BoardRow,
  BoardScope,
} from '../common/board-access.js';
import {
  projectActivity,
  type Activity,
  type ActivityRow,
} from './board-activity.js';

const fields = 'id_tablero, id_creador, nombre, fecha_creacion, archivado';

@Injectable()
export class BoardsRepository {
  async inventory(client: PoolClient, userId: string): Promise<BoardScope[]> {
    const { rows } = await client.query<BoardRow & { rol: BoardRole }>(
      `SELECT t.id_tablero, t.id_creador, t.nombre, t.fecha_creacion, t.archivado, m.rol
       FROM public.miembros_tablero m JOIN public.tableros t USING (id_tablero)
       WHERE m.id_usuario = $1 ORDER BY t.fecha_creacion, t.id_tablero`,
      [userId],
    );
    return rows.map((row) => ({ board: row, role: row.rol }));
  }

  async create(
    client: PoolClient,
    userId: string,
    name: string,
  ): Promise<BoardScope> {
    const {
      rows: [board],
    } = await client.query<BoardRow>(
      'INSERT INTO public.tableros (id_creador, nombre) VALUES ($1, $2) RETURNING ' +
        fields,
      [userId, name],
    );
    await client.query(
      "INSERT INTO public.miembros_tablero (id_tablero, id_usuario, rol) VALUES ($1, $2, 'ADMIN')",
      [board.id_tablero, userId],
    );
    return { board, role: 'ADMIN' };
  }

  async rename(
    client: PoolClient,
    boardId: string,
    name: string,
  ): Promise<BoardRow> {
    const {
      rows: [board],
    } = await client.query<BoardRow>(
      'UPDATE public.tableros SET nombre = $2 WHERE id_tablero = $1 RETURNING ' +
        fields,
      [boardId, name],
    );
    return board;
  }

  async setArchived(
    client: PoolClient,
    boardId: string,
    archived: boolean,
  ): Promise<BoardRow> {
    const {
      rows: [board],
    } = await client.query<BoardRow>(
      'UPDATE public.tableros SET archivado = $2 WHERE id_tablero = $1 RETURNING ' +
        fields,
      [boardId, archived],
    );
    return board;
  }

  async history(client: PoolClient, boardId: string): Promise<Activity[]> {
    const { rows } = await client.query<ActivityRow>(
      `SELECT id_historial, id_tablero, id_tarjeta, id_usuario, actor_nombre,
              accion, detalle, fecha_hora
       FROM public.historial
       WHERE id_tablero = $1
       ORDER BY fecha_hora DESC, id_historial DESC`,
      [boardId],
    );
    return rows.map(projectActivity);
  }
}
