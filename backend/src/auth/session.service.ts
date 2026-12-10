import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../database/database.service.js';
import { unauthenticated } from './auth-http.js';
import type { AuthContext } from './token.service.js';

interface SessionRow {
  expira_en: Date;
  revocada_en: Date | null;
}

@Injectable()
export class SessionService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
  ) {}

  async transaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.database.getPool().connect();
    let discard: Error | undefined;
    try {
      await client.query('BEGIN');
      await client.query("SET LOCAL lock_timeout = '5s'");
      await client.query("SET LOCAL statement_timeout = '10s'");
      const result = await run(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        discard = rollbackError as Error;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  async assertActive(
    context: AuthContext,
    client?: PoolClient,
    lock?: 'share' | 'update',
  ): Promise<void> {
    if (lock && !client) throw new Error('El bloqueo requiere una transacción');
    const row = await this.find(context, client, lock);
    if (row.revocada_en) throw unauthenticated();
  }

  async logout(
    context: AuthContext,
    validateRequest: () => void,
  ): Promise<void> {
    await this.transaction(async (client) => {
      const row = await this.find(context, client, 'update');
      validateRequest();
      if (!row.revocada_en) {
        await client.query(
          'UPDATE public.sesiones SET revocada_en = GREATEST(clock_timestamp(), creada_en) WHERE id_sesion = $1',
          [context.sid],
        );
      }
    });
  }

  // Call after locking the account and validating the current session.
  async revokeForUser(
    client: PoolClient,
    userId: string,
    exceptSession?: string,
  ): Promise<void> {
    const parameters = [userId, exceptSession ?? null];
    const condition =
      'id_usuario = $1 AND ($2::uuid IS NULL OR id_sesion <> $2) AND revocada_en IS NULL';
    await client.query(
      'SELECT id_sesion FROM public.sesiones WHERE ' +
        condition +
        ' ORDER BY id_sesion FOR UPDATE',
      parameters,
    );
    await client.query(
      'UPDATE public.sesiones SET revocada_en = GREATEST(clock_timestamp(), creada_en) WHERE ' +
        condition,
      parameters,
    );
  }

  private async find(
    context: AuthContext,
    client?: PoolClient,
    lock?: 'share' | 'update',
  ): Promise<SessionRow> {
    const locking =
      lock === 'share'
        ? ' FOR SHARE OF s'
        : lock === 'update'
          ? ' FOR UPDATE OF s'
          : '';
    const {
      rows: [row],
    } = await (client ?? this.database.getPool()).query<SessionRow>(
      'SELECT s.expira_en, s.revocada_en FROM public.sesiones s JOIN public.usuarios u USING (id_usuario) ' +
        'WHERE s.id_sesion = $1 AND s.id_usuario = $2' +
        locking,
      [context.sid, context.sub],
    );
    const now = Date.now();
    if (!row || row.expira_en.getTime() <= now || context.exp * 1000 <= now)
      throw unauthenticated();
    return row;
  }
}
