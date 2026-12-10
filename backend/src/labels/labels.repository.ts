import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { labelFields, type Label } from '../common/kanban-projection.js';
import type { CreateLabelDto, EditLabelDto } from './labels.dto.js';

@Injectable()
export class LabelsRepository {
  async boardId(
    client: PoolClient,
    labelId: string,
  ): Promise<string | undefined> {
    const {
      rows: [row],
    } = await client.query<{ id_tablero: string }>(
      'SELECT id_tablero FROM public.etiquetas WHERE id_etiqueta = $1',
      [labelId],
    );
    return row?.id_tablero;
  }

  async create(
    client: PoolClient,
    boardId: string,
    input: CreateLabelDto,
  ): Promise<Label> {
    const {
      rows: [label],
    } = await client.query<Label>(
      `INSERT INTO public.etiquetas (id_tablero, nombre, color)
       VALUES ($1, $2, $3) RETURNING ${labelFields}`,
      [boardId, input.name, input.color],
    );
    return label;
  }

  async lock(
    client: PoolClient,
    boardId: string,
    labelId: string,
  ): Promise<Label | undefined> {
    const {
      rows: [label],
    } = await client.query<Label>(
      `SELECT ${labelFields} FROM public.etiquetas
       WHERE id_tablero = $1 AND id_etiqueta = $2 FOR UPDATE`,
      [boardId, labelId],
    );
    return label;
  }

  async edit(
    client: PoolClient,
    label: Label,
    change: EditLabelDto,
  ): Promise<Label> {
    const {
      rows: [result],
    } = await client.query<Label>(
      `UPDATE public.etiquetas SET nombre = coalesce($3, nombre), color = coalesce($4, color)
       WHERE id_tablero = $1 AND id_etiqueta = $2 RETURNING ${labelFields}`,
      [label.boardId, label.id, change.name ?? null, change.color ?? null],
    );
    return result;
  }

  async lockAffectedCards(
    client: PoolClient,
    boardId: string,
    labelId: string,
  ): Promise<string[]> {
    const { rows } = await client.query<{ id_tarjeta: string }>(
      `SELECT t.id_tarjeta FROM public.tarjetas_etiquetas e
       JOIN public.tarjetas t USING (id_tablero, id_tarjeta)
       WHERE e.id_tablero = $1 AND e.id_etiqueta = $2
       ORDER BY t.id_tarjeta FOR UPDATE OF t`,
      [boardId, labelId],
    );
    return rows.map(({ id_tarjeta }) => id_tarjeta);
  }

  async remove(
    client: PoolClient,
    label: Label,
    affected: string[],
  ): Promise<void> {
    await client.query(
      'DELETE FROM public.etiquetas WHERE id_tablero = $1 AND id_etiqueta = $2',
      [label.boardId, label.id],
    );
    if (affected.length)
      await client.query(
        `UPDATE public.tarjetas SET fecha_actualizacion = statement_timestamp()
         WHERE id_tablero = $1 AND id_tarjeta = ANY($2::uuid[])`,
        [label.boardId, affected],
      );
  }
}
