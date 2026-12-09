import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { ApiError } from '../auth/auth-http.js';
import { SessionService } from '../auth/session.service.js';
import type { AuthContext } from '../auth/token.service.js';
import { missingBoard, type BoardPolicy } from '../common/board-access.js';
import { BoardEvents } from '../common/board-events.js';
import { BoardTransactions } from '../common/board-transactions.js';
import { KanbanProjection } from '../common/kanban-projection.js';
import { lockBoardLists, type List } from '../common/list-projection.js';
import {
  maxPgInteger,
  type CreateListDto,
  type EditListDto,
} from './lists.dto.js';
import { ListsRepository } from './lists.repository.js';

const adminPolicy: BoardPolicy = { roles: ['ADMIN'], activeOnly: true };
const archivedPolicy: BoardPolicy = {
  roles: ['ADMIN', 'MIEMBRO'],
  activeOnly: true,
};

@Injectable()
export class ListsService {
  constructor(
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(BoardEvents) private readonly events: BoardEvents,
    @Inject(KanbanProjection) private readonly projection: KanbanProjection,
    @Inject(ListsRepository) private readonly lists: ListsRepository,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  archived(actor: AuthContext, boardId: string) {
    return this.transactions.read(actor, async (client) => {
      await this.transactions.scope(client, boardId, actor, archivedPolicy);
      return this.projection.lists(client, boardId, true);
    });
  }

  create(actor: AuthContext, boardId: string, input: CreateListDto) {
    return this.transactions.mutate(
      actor,
      boardId,
      adminPolicy,
      async (client) => {
        const position = await this.lists.nextPosition(client, boardId);
        if (position > maxPgInteger)
          throw new ApiError(
            409,
            'POSITION_LIMIT',
            'Se alcanzó el límite de posiciones',
          );
        const list = await this.lists.create(client, boardId, position, input);
        await this.events.append(client, actor, {
          boardId,
          action: 'LIST_CREATED',
          detail: 'Creó una lista.',
        });
        return list;
      },
    );
  }

  edit(actor: AuthContext, listId: string, input: EditListDto) {
    return this.mutateList(actor, listId, async (client, list) => {
      if (list.archived)
        throw new ApiError(409, 'ARCHIVED', 'La lista está archivada');
      const change: EditListDto = {};
      if (input.name !== undefined && input.name !== list.name)
        change.name = input.name;
      if (input.wipLimit !== undefined && input.wipLimit !== list.wipLimit)
        change.wipLimit = input.wipLimit;
      if (change.name === undefined && change.wipLimit === undefined)
        return list;

      const updated = await this.lists.edit(client, list, change);
      await this.events.append(client, actor, {
        boardId: list.boardId,
        action: 'LIST_UPDATED',
        detail: 'Editó una lista.',
      });
      return updated;
    });
  }

  archive(actor: AuthContext, listId: string, archived: boolean) {
    return this.mutateList(actor, listId, async (client, list) => {
      if (list.archived === archived)
        throw new ApiError(
          409,
          'ALREADY_IN_STATE',
          'La lista ya tiene el estado solicitado',
        );
      const updated = await this.lists.archive(client, list, archived);
      await this.events.append(client, actor, {
        boardId: list.boardId,
        action: archived ? 'LIST_ARCHIVED' : 'LIST_RESTORED',
        detail: archived ? 'Archivó una lista.' : 'Restauró una lista.',
      });
      return updated;
    });
  }

  private mutateList(
    actor: AuthContext,
    listId: string,
    operation: (client: PoolClient, list: List) => Promise<List>,
  ) {
    return this.transactions.mutateResource(
      actor,
      (client) => this.lists.boardId(client, listId),
      adminPolicy,
      async (client, { board }) => {
        const [list] = await lockBoardLists(client, board.id_tablero, [listId]);
        await this.sessions.assertActive(actor, client);
        if (!list) throw missingBoard();
        return operation(client, list);
      },
    );
  }
}
