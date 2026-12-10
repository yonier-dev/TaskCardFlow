import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { ApiError } from '../auth/auth-http.js';
import { SessionService } from '../auth/session.service.js';
import type { AuthContext } from '../auth/token.service.js';
import { missingBoard, type BoardPolicy } from '../common/board-access.js';
import { BoardEvents } from '../common/board-events.js';
import { BoardTransactions } from '../common/board-transactions.js';
import type { Checklist, Item } from '../common/card-detail-projection.js';
import { maxPgInteger } from '../common/http-input.js';
import { lockBoardLists } from '../common/list-projection.js';
import type { ChecklistNameDto, ItemDescriptionDto, ItemStateDto } from './checklists.dto.js';
import {
  ChecklistsRepository,
  type ChecklistScopeRow,
  type ItemScopeRow,
} from './checklists.repository.js';

const admins: BoardPolicy = { roles: ['ADMIN'], activeOnly: true };
const editors: BoardPolicy = { roles: ['ADMIN', 'MIEMBRO'], activeOnly: true };

function requireActiveCardState(
  card: { listArchived: boolean; archived: boolean; removed: boolean },
  boardArchived: boolean,
): void {
  if (card.removed) throw missingBoard();
  if (boardArchived || card.listArchived || card.archived) {
    throw new ApiError(409, 'ARCHIVED', 'El recurso estǭ archivado');
  }
}

function isDuplicateChecklist(error: unknown): boolean {
  const violation = error as { code?: string; constraint?: string } | null;
  return violation?.code === '23505' &&
    violation.constraint === 'checklists_id_tarjeta_key';
}

@Injectable()
export class ChecklistsService {
  constructor(
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(BoardEvents) private readonly events: BoardEvents,
    @Inject(ChecklistsRepository) private readonly checklists: ChecklistsRepository,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  create(actor: AuthContext, cardId: string, input: ChecklistNameDto): Promise<Checklist> {
    return this.transactions.mutateResource(
      actor,
      (client) => this.checklists.cardBoardId(client, cardId),
      admins,
      async (client, { board }) => {
        const source = await this.checklists.locateCard(client, cardId);
        if (source?.boardId !== board.id_tablero) throw missingBoard();
        const [list] = await lockBoardLists(client, source.boardId, [source.listId]);
        if (!list) throw missingBoard();
        const card = await this.checklists.lockCard(client, source);
        await this.sessions.assertActive(actor, client);
        if (!card) throw missingBoard();
        requireActiveCardState(card, board.archivado);

        // Check under board/list/card lock first; UNIQUE is the race fallback.
        const existing = await this.checklists.findChecklistByCard(client, cardId);
        if (existing) {
          throw new ApiError(409, 'CHECKLIST_EXISTS', 'La tarjeta ya tiene un checklist');
        }

        let checklistId: string;
        try {
          checklistId = await this.checklists.createChecklist(client, cardId, input.name);
        } catch (error) {
          if (isDuplicateChecklist(error)) {
            throw new ApiError(409, 'CHECKLIST_EXISTS', 'La tarjeta ya tiene un checklist');
          }
          throw error;
        }

        await this.events.append(client, actor, {
          boardId: card.boardId,
          cardId,
          action: 'CHECKLIST_CREATED',
          detail: 'Cre�� un checklist.',
        });
        const checklist = await this.checklists.getChecklist(client, checklistId);
        if (!checklist) throw missingBoard();
        return checklist;
      },
    );
  }

  rename(actor: AuthContext, checklistId: string, input: ChecklistNameDto): Promise<Checklist> {
    return this.mutateChecklist(actor, checklistId, admins, async (client, checklist) => {
      if (input.name !== checklist.name) {
        await this.checklists.renameChecklist(client, checklist.id, input.name);
        await this.events.append(client, actor, {
          boardId: checklist.boardId,
          cardId: checklist.cardId,
          action: 'CHECKLIST_RENAMED',
          detail: 'Renombr�� un checklist.',
        });
      }
      const projected = await this.checklists.getChecklist(client, checklist.id);
      if (!projected) throw missingBoard();
      return projected;
    });
  }

  remove(actor: AuthContext, checklistId: string): Promise<void> {
    return this.mutateChecklist(actor, checklistId, admins, async (client, checklist) => {
      await this.checklists.deleteChecklist(client, checklist.id);
      await this.events.append(client, actor, {
        boardId: checklist.boardId,
        cardId: checklist.cardId,
        action: 'CHECKLIST_DELETED',
        detail: 'Elimin�� un checklist.',
      });
    });
  }

  addItem(actor: AuthContext, checklistId: string, input: ItemDescriptionDto): Promise<Item> {
    return this.mutateChecklist(actor, checklistId, admins, async (client, checklist) => {
      const position = await this.checklists.nextItemPosition(client, checklist.id);
      if (position > maxPgInteger) {
        throw new ApiError(409, 'POSITION_LIMIT', 'Se alcanz�� el l��mite de posiciones');
      }
      const item = await this.checklists.createItem(client, checklist.id, input.description, position);
      await this.events.append(client, actor, {
        boardId: checklist.boardId,
        cardId: checklist.cardId,
        action: 'ITEM_CREATED',
        detail: 'Agreg�� un ��tem al checklist.',
      });
      return item;
    });
  }

  editItem(actor: AuthContext, itemId: string, input: ItemDescriptionDto): Promise<Item> {
    return this.mutateItem(actor, itemId, admins, async (client, item) => {
      if (input.description !== item.description) {
        await this.checklists.editItemDescription(client, item.id, input.description);
        await this.events.append(client, actor, {
          boardId: item.boardId,
          cardId: item.cardId,
          action: 'ITEM_UPDATED',
          detail: 'Edit�� un ��tem del checklist.',
        });
      }
      return {
        id: item.id,
        checklistId: item.checklistId,
        description: input.description,
        completed: item.completed,
      };
    });
  }

  setItemState(actor: AuthContext, itemId: string, input: ItemStateDto): Promise<Item> {
    return this.mutateItem(actor, itemId, editors, async (client, item) => {
      if (input.completed !== item.completed) {
        await this.checklists.setItemCompleted(client, item.id, input.completed);
        await this.events.append(client, actor, {
          boardId: item.boardId,
          cardId: item.cardId,
          action: input.completed ? 'ITEM_COMPLETED' : 'ITEM_REOPENED',
          detail: input.completed ? 'Marc�� un ��tem como completado.' : 'Reabri�� un ��tem del checklist.',
        });
      }
      return {
        id: item.id,
        checklistId: item.checklistId,
        description: item.description,
        completed: input.completed,
      };
    });
  }

  removeItem(actor: AuthContext, itemId: string): Promise<void> {
    return this.mutateItem(actor, itemId, admins, async (client, item) => {
      await this.checklists.deleteItem(client, item.id);
      await this.events.append(client, actor, {
        boardId: item.boardId,
        cardId: item.cardId,
        action: 'ITEM_DELETED',
        detail: 'Elimin�� un ��tem del checklist.',
      });
    });
  }

  private mutateChecklist<T>(
    actor: AuthContext,
    checklistId: string,
    policy: BoardPolicy,
    operation: (client: PoolClient, checklist: ChecklistScopeRow) => Promise<T>,
  ): Promise<T> {
    return this.transactions.mutateResource(
      actor,
      (client) => this.checklists.checklistBoardId(client, checklistId),
      policy,
      async (client, { board }) => {
        const source = await this.checklists.locateChecklist(client, checklistId);
        if (source?.boardId !== board.id_tablero) throw missingBoard();
        const [list] = await lockBoardLists(client, source.boardId, [source.listId]);
        if (!list) throw missingBoard();
        const card = await this.checklists.lockCard(client, {
          id: source.cardId,
          boardId: source.boardId,
          listId: source.listId,
          listArchived: source.listArchived,
          archived: source.cardArchived,
          removed: source.cardRemoved,
        });
        await this.sessions.assertActive(actor, client);
        if (!card) throw missingBoard();
        requireActiveCardState(card, board.archivado);
        const checklist = await this.checklists.lockChecklist(client, source);
        if (!checklist) throw missingBoard();
        return operation(client, checklist);
      },
    );
  }

  private mutateItem<T>(
    actor: AuthContext,
    itemId: string,
    policy: BoardPolicy,
    operation: (client: PoolClient, item: ItemScopeRow) => Promise<T>,
  ): Promise<T> {
    return this.transactions.mutateResource(
      actor,
      (client) => this.checklists.itemBoardId(client, itemId),
      policy,
      async (client, { board }) => {
        const source = await this.checklists.locateItem(client, itemId);
        if (source?.boardId !== board.id_tablero) throw missingBoard();
        const [list] = await lockBoardLists(client, source.boardId, [source.listId]);
        if (!list) throw missingBoard();
        const card = await this.checklists.lockCard(client, {
          id: source.cardId,
          boardId: source.boardId,
          listId: source.listId,
          listArchived: source.listArchived,
          archived: source.cardArchived,
          removed: source.cardRemoved,
        });
        await this.sessions.assertActive(actor, client);
        if (!card) throw missingBoard();
        requireActiveCardState(card, board.archivado);
        const item = await this.checklists.lockItem(client, source);
        if (!item) throw missingBoard();
        return operation(client, item);
      },
    );
  }
}
