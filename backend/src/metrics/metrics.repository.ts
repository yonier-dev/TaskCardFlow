import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { activeCardPredicate } from '../common/card-projection.js';
import type { ListCount } from './metrics.dto.js';

@Injectable()
export class MetricsRepository {
  async counts(client: PoolClient, boardId: string): Promise<ListCount[]> {
    const { rows } = await client.query<
      Omit<ListCount, 'count'> & { count: string }
    >(
      `SELECT l.id_lista AS id, l.nombre AS name, count(c.id_tarjeta) AS count
       FROM public.listas l
       LEFT JOIN public.tarjetas c
         ON c.id_lista = l.id_lista AND c.id_tablero = l.id_tablero
         AND ${activeCardPredicate}
       WHERE l.id_tablero = $1 AND NOT l.archivada
       GROUP BY l.id_lista, l.nombre, l.posicion
       ORDER BY l.posicion, l.id_lista`,
      [boardId],
    );
    return rows.map(({ count, ...list }) => ({
      ...list,
      count: Number(count),
    }));
  }
}
