import { Injectable } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import {
  userFields,
  type AccountRow,
  type UserRow,
} from './user.js';

type Queryable = Pool | PoolClient;

@Injectable()
export class UsersRepository {
  async profile(source: Queryable, userId: string): Promise<UserRow | undefined> {
    const {
      rows: [row],
    } = await source.query<UserRow>(
      'SELECT ' + userFields + ' FROM public.usuarios WHERE id_usuario = $1',
      [userId],
    );
    return row;
  }

  async credentials(
    source: Queryable,
    userId: string,
  ): Promise<AccountRow | undefined> {
    const {
      rows: [row],
    } = await source.query<AccountRow>(
      'SELECT ' +
        userFields +
        ', password_hash FROM public.usuarios WHERE id_usuario = $1',
      [userId],
    );
    return row;
  }

  async lockAccount(
    client: PoolClient,
    userId: string,
  ): Promise<AccountRow | undefined> {
    const {
      rows: [row],
    } = await client.query<AccountRow>(
      'SELECT ' +
        userFields +
        ', password_hash FROM public.usuarios WHERE id_usuario = $1 FOR NO KEY UPDATE',
      [userId],
    );
    return row;
  }

  async updateProfile(
    client: PoolClient,
    userId: string,
    changes: {
      name?: string;
      email?: string;
      photo?: string | null;
    },
  ): Promise<UserRow> {
    const assignments: string[] = [];
    const values: unknown[] = [userId];
    if (changes.name !== undefined) {
      assignments.push('nombre = $' + (values.length + 1));
      values.push(changes.name);
    }
    if (changes.email !== undefined) {
      assignments.push('correo = $' + (values.length + 1));
      values.push(changes.email);
    }
    if (changes.photo !== undefined) {
      assignments.push('foto_perfil = $' + (values.length + 1));
      values.push(changes.photo);
    }
    if (assignments.length === 0)
      throw new Error('La actualización de perfil no contiene campos');

    const {
      rows: [row],
    } = await client.query<UserRow>(
      'UPDATE public.usuarios SET ' +
        assignments.join(', ') +
        ' WHERE id_usuario = $1 RETURNING ' +
        userFields,
      values,
    );
    return row;
  }

  async updatePassword(
    client: PoolClient,
    userId: string,
    passwordHash: string,
  ): Promise<void> {
    await client.query(
      'UPDATE public.usuarios SET password_hash = $2 WHERE id_usuario = $1',
      [userId, passwordHash],
    );
  }
}
