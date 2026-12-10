import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { SessionService } from '../auth/session.service.js';
import type { AuthContext } from '../auth/token.service.js';
import { missingBoard, type BoardPolicy } from '../common/board-access.js';
import { BoardEvents } from '../common/board-events.js';
import { BoardTransactions } from '../common/board-transactions.js';
import type { CreateLabelDto, EditLabelDto } from './labels.dto.js';
import { LabelsRepository } from './labels.repository.js';

const admins: BoardPolicy = { roles: ['ADMIN'], activeOnly: true };

@Injectable()
export class LabelsService {
  constructor(
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(BoardEvents) private readonly events: BoardEvents,
    @Inject(LabelsRepository) private readonly labels: LabelsRepository,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  create(actor: AuthContext, boardId: string, input: CreateLabelDto) {
    return this.transactions.mutate(actor, boardId, admins, async (client) => {
      const label = await this.labels.create(client, boardId, input);
      await this.events.append(client, actor, {
        boardId,
        action: 'LABEL_CREATED',
        detail: 'Creó una etiqueta.',
      });
      return label;
    });
  }

  edit(actor: AuthContext, labelId: string, input: EditLabelDto) {
    return this.mutateLabel(actor, labelId, async (client, boardId) => {
      const label = await this.labels.lock(client, boardId, labelId);
      await this.sessions.assertActive(actor, client);
      if (!label) throw missingBoard();
      const change: EditLabelDto = {};
      if (input.name !== undefined && input.name !== label.name.trim())
        change.name = input.name;
      if (input.color !== undefined && input.color !== label.color)
        change.color = input.color;
      if (!Object.keys(change).length) return label;

      const updated = await this.labels.edit(client, label, change);
      await this.events.append(client, actor, {
        boardId,
        action: 'LABEL_UPDATED',
        detail: 'Editó una etiqueta.',
      });
      return updated;
    });
  }

  remove(actor: AuthContext, labelId: string) {
    return this.mutateLabel(actor, labelId, async (client, boardId) => {
      const affected = await this.labels.lockAffectedCards(
        client,
        boardId,
        labelId,
      );
      const label = await this.labels.lock(client, boardId, labelId);
      await this.sessions.assertActive(actor, client);
      if (!label) throw missingBoard();
      await this.labels.remove(client, label, affected);
      await this.events.append(client, actor, {
        boardId,
        action: 'LABEL_DELETED',
        detail: 'Eliminó una etiqueta.',
      });
    });
  }

  private mutateLabel<T>(
    actor: AuthContext,
    labelId: string,
    operation: (client: PoolClient, boardId: string) => Promise<T>,
  ): Promise<T> {
    return this.transactions.mutateResource(
      actor,
      (client) => this.labels.boardId(client, labelId),
      admins,
      (client, { board }) => operation(client, board.id_tablero),
    );
  }
}
