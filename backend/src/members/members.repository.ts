import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { BoardRole } from '../common/board-access.js';
import type { Member } from './members.dto.js';

type Membership = Pick<Member, 'id' | 'boardId' | 'userId' | 'role'>;
type Account = Pick<Member, 'userId' | 'name' | 'email'>;
type MemberRow = Omit<Member, 'isCreator'>;

const membershipFields =
  'id_miembro AS id, id_tablero AS "boardId", id_usuario AS "userId", rol AS role';
const memberFields =
  'm.id_miembro AS id, m.id_tablero AS "boardId", m.id_usuario AS "userId", m.rol AS role, u.nombre AS name, u.correo AS email';

@Injectable()
export class MembersRepository {
  async list(client: PoolClient, boardId: string): Promise<MemberRow[]> {
    const { rows } = await client.query<MemberRow>(
      `SELECT ${memberFields} FROM public.miembros_tablero m
       JOIN public.usuarios u USING (id_usuario)
       WHERE m.id_tablero = $1 ORDER BY m.fecha_ingreso, m.id_miembro`,
      [boardId],
    );
    return rows;
  }

  async account(
    client: PoolClient,
    email: string,
  ): Promise<Account | undefined> {
    const {
      rows: [user],
    } = await client.query<Account>(
      'SELECT id_usuario AS "userId", nombre AS name, correo AS email FROM public.usuarios WHERE lower(correo) = $1',
      [email],
    );
    return user;
  }

  async add(
    client: PoolClient,
    boardId: string,
    userId: string,
    role: BoardRole,
  ): Promise<Membership | undefined> {
    const {
      rows: [member],
    } = await client.query<Membership>(
      `INSERT INTO public.miembros_tablero (id_tablero, id_usuario, rol) VALUES ($1, $2, $3)
       ON CONFLICT ON CONSTRAINT uq_miembros_tablero_usuario_tablero DO NOTHING RETURNING ${membershipFields}`,
      [boardId, userId, role],
    );
    return member;
  }

  async find(
    client: PoolClient,
    boardId: string,
    userId: string,
  ): Promise<MemberRow | undefined> {
    const {
      rows: [member],
    } = await client.query<MemberRow>(
      `SELECT ${memberFields} FROM public.miembros_tablero m JOIN public.usuarios u USING (id_usuario)
       WHERE m.id_tablero = $1 AND m.id_usuario = $2`,
      [boardId, userId],
    );
    return member;
  }

  async changeRole(
    client: PoolClient,
    boardId: string,
    userId: string,
    role: BoardRole,
  ): Promise<MemberRow> {
    const {
      rows: [member],
    } = await client.query<MemberRow>(
      `UPDATE public.miembros_tablero m SET rol = $3 FROM public.usuarios u
       WHERE m.id_tablero = $1 AND m.id_usuario = $2 AND u.id_usuario = m.id_usuario
       RETURNING ${memberFields}`,
      [boardId, userId, role],
    );
    return member;
  }

  async remove(client: PoolClient, member: MemberRow): Promise<void> {
    const { rows } = await client.query<{ id_tarjeta: string }>(
      `SELECT t.id_tarjeta FROM public.asignaciones a JOIN public.tarjetas t USING (id_tablero, id_tarjeta)
       WHERE a.id_tablero = $1 AND a.id_miembro = $2 ORDER BY t.id_tarjeta FOR UPDATE OF t`,
      [member.boardId, member.id],
    );
    await client.query(
      'DELETE FROM public.miembros_tablero WHERE id_tablero = $1 AND id_usuario = $2',
      [member.boardId, member.userId],
    );
    if (rows.length > 0) {
      await client.query(
        `UPDATE public.tarjetas SET fecha_actualizacion = statement_timestamp()
         WHERE id_tablero = $1 AND id_tarjeta = ANY($2::uuid[])`,
        [member.boardId, rows.map(({ id_tarjeta }) => id_tarjeta)],
      );
    }
  }
}
