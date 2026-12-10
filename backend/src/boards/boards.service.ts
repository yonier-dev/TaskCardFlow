import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../auth/auth-http.js';
import type { AuthContext } from '../auth/token.service.js';
import { boardSummary, type BoardPolicy } from '../common/board-access.js';
import { BoardEvents } from '../common/board-events.js';
import { BoardTransactions } from '../common/board-transactions.js';
import { KanbanProjection } from '../common/kanban-projection.js';
import { BoardsRepository } from './boards.repository.js';

const activeAdminPolicy: BoardPolicy = { roles: ['ADMIN'], activeOnly: true };
const archivePolicy: BoardPolicy = { roles: ['ADMIN'], activeOnly: false };
const kanbanPolicy: BoardPolicy = {
  roles: ['ADMIN', 'MIEMBRO', 'OBSERVADOR'],
  activeOnly: true,
};

@Injectable()
export class BoardsService {
  constructor(
    @Inject(BoardsRepository) private readonly boards: BoardsRepository,
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(BoardEvents) private readonly events: BoardEvents,
    @Inject(KanbanProjection) private readonly projection: KanbanProjection,
  ) {}

  inventory(actor: AuthContext) {
    return this.transactions.read(actor, async (client) =>
      (await this.boards.inventory(client, actor.sub)).map(boardSummary),
    );
  }

  create(actor: AuthContext, name: string) {
    return this.transactions.write(actor, async (client) => {
      const created = await this.boards.create(client, actor.sub, name);
      await this.events.append(client, actor, {
        boardId: created.board.id_tablero,
        action: 'BOARD_CREATED',
        detail: 'Creó el tablero.',
      });
      return boardSummary(created);
    });
  }

  rename(actor: AuthContext, boardId: string, name: string) {
    return this.transactions.mutate(
      actor,
      boardId,
      activeAdminPolicy,
      async (client, scope) => {
        if (scope.board.nombre === name) return boardSummary(scope);
        const board = await this.boards.rename(client, boardId, name);
        await this.events.append(client, actor, {
          boardId,
          action: 'BOARD_RENAMED',
          detail: 'Renombró el tablero.',
        });
        return boardSummary({ board, role: scope.role });
      },
    );
  }

  archive(actor: AuthContext, boardId: string, archived: boolean) {
    return this.transactions.mutate(
      actor,
      boardId,
      archivePolicy,
      async (client, scope) => {
        if (scope.board.archivado === archived) {
          throw new ApiError(
            409,
            'ALREADY_IN_STATE',
            'El tablero ya tiene el estado solicitado',
          );
        }
        const board = await this.boards.setArchived(client, boardId, archived);
        await this.events.append(client, actor, {
          boardId,
          action: archived ? 'BOARD_ARCHIVED' : 'BOARD_RESTORED',
          detail: archived ? 'Archivó el tablero.' : 'Restauró el tablero.',
        });
        return boardSummary({ board, role: scope.role });
      },
    );
  }

  kanban(actor: AuthContext, boardId: string) {
    return this.transactions.read(actor, async (client) => {
      const scope = await this.transactions.scope(
        client,
        boardId,
        actor,
        kanbanPolicy,
      );
      return this.projection.snapshot(client, boardSummary(scope));
    });
  }

  history(actor: AuthContext, boardId: string) {
    return this.transactions.read(actor, async (client) => {
      await this.transactions.scope(client, boardId, actor, activeAdminPolicy);
      return this.boards.history(client, boardId);
    });
  }
}
