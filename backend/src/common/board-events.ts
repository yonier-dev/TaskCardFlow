import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { AuthContext } from '../auth/token.service.js';

export interface BoardEvent {
  boardId: string;
  cardId?: string;
  action: string;
  detail: string;
}

@Injectable()
export class BoardEvents {
  async append(
    client: PoolClient,
    actor: AuthContext,
    event: BoardEvent,
  ): Promise<void> {
    const result = await client.query(
      `INSERT INTO public.historial (id_usuario, actor_nombre, id_tablero, id_tarjeta, accion, detalle)
       SELECT id_usuario, nombre, $2, $3, $4, $5 FROM public.usuarios WHERE id_usuario = $1`,
      [
        actor.sub,
        event.boardId,
        event.cardId ?? null,
        event.action,
        event.detail,
      ],
    );
    if (result.rowCount !== 1)
      throw new Error('No se pudo registrar el actor del evento');
  }
}
