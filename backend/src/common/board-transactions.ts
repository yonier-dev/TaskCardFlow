import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { ApiError } from '../auth/auth-http.js';
import { SessionService } from '../auth/session.service.js';
import type { AuthContext } from '../auth/token.service.js';
import { DatabaseService } from '../database/database.service.js';
import {
  authorizeBoard,
  missingBoard,
  type BoardPolicy,
  type BoardRole,
  type BoardRow,
  type BoardScope,
} from './board-access.js';

const retryable = new Set(['40001', '40P01']);
const uncertainCommit = () =>
  new ApiError(503, 'SERVICE_UNAVAILABLE', 'No se pudo confirmar la operación');

@Injectable()
export class BoardTransactions {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  read<T>(
    actor: AuthContext,
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    return this.run('read', async (client) => {
      await this.sessions.assertActive(actor, client);
      return operation(client);
    });
  }

  write<T>(
    actor: AuthContext,
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    return this.run('write', async (client) => {
      await this.sessions.assertActive(actor, client, 'share');
      return operation(client);
    });
  }

  mutate<T>(
    actor: AuthContext,
    boardId: string,
    policy: BoardPolicy,
    operation: (client: PoolClient, scope: BoardScope) => Promise<T>,
  ): Promise<T> {
    return this.mutateResource(actor, async () => boardId, policy, operation);
  }

  mutateResource<T>(
    actor: AuthContext,
    resolveBoardId: (client: PoolClient) => Promise<string | undefined>,
    policy: BoardPolicy,
    operation: (client: PoolClient, scope: BoardScope) => Promise<T>,
  ): Promise<T> {
    return this.write(actor, async (client) => {
      const boardId = await resolveBoardId(client);
      // Avoid locking an unrelated board; definitive authorization follows the lock.
      if (!boardId || !(await this.resolve(client, boardId, actor.sub))) {
        throw missingBoard();
      }

      const locked = await client.query(
        'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
        [boardId],
      );
      const current = locked.rowCount
        ? await this.resolve(client, boardId, actor.sub)
        : undefined;
      await this.sessions.assertActive(actor, client);
      if (!current || (await resolveBoardId(client)) !== boardId) {
        throw missingBoard();
      }
      return operation(client, authorizeBoard(current, policy));
    });
  }

  async scope(
    client: PoolClient,
    boardId: string,
    actor: AuthContext,
    policy: BoardPolicy,
  ): Promise<BoardScope> {
    return authorizeBoard(
      await this.resolve(client, boardId, actor.sub),
      policy,
    );
  }

  private async resolve(
    client: PoolClient,
    boardId: string,
    userId: string,
  ): Promise<BoardScope | undefined> {
    const {
      rows: [row],
    } = await client.query<BoardRow & { rol: BoardRole }>(
      `SELECT t.id_tablero, t.id_creador, t.nombre, t.fecha_creacion, t.archivado, m.rol
       FROM public.tableros t JOIN public.miembros_tablero m USING (id_tablero)
       WHERE t.id_tablero = $1 AND m.id_usuario = $2`,
      [boardId, userId],
    );
    return row && { board: row, role: row.rol };
  }

  private async run<T>(
    mode: 'read' | 'write',
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      const client = await this.database.getPool().connect();
      let committing = false;
      let discard: Error | undefined;
      try {
        await client.query(
          mode === 'read'
            ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
            : 'BEGIN',
        );
        await client.query("SET LOCAL lock_timeout = '5s'");
        await client.query("SET LOCAL statement_timeout = '10s'");
        const result = await operation(client);
        committing = true;
        await client.query('COMMIT');
        return result;
      } catch (error) {
        const pg = error as { code?: string; severity?: string } | null;
        const code = pg?.code ?? '';
        // A lost connection during COMMIT leaves the outcome unknown.
        if (
          committing &&
          (!pg?.severity || /^(08|40003|57P0[123])/.test(code))
        ) {
          discard = uncertainCommit();
          throw discard;
        }
        try {
          await client.query('ROLLBACK');
        } catch {
          discard = new Error('No se pudo revertir la transacción');
        }
        if (!discard && retryable.has(code) && attempt < 2) continue;
        throw error;
      } finally {
        client.release(discard);
      }
    }
  }
}
