import { Inject, Injectable } from '@nestjs/common';
import { ApiError } from '../auth/auth-http.js';
import { SessionService } from '../auth/session.service.js';
import type { AuthContext } from '../auth/token.service.js';
import { missingBoard, type BoardPolicy } from '../common/board-access.js';
import { BoardEvents } from '../common/board-events.js';
import { BoardTransactions } from '../common/board-transactions.js';
import type { Comment } from '../common/card-detail-projection.js';
import { lockBoardLists } from '../common/list-projection.js';
import type { CreateCommentDto } from './comments.dto.js';
import { CommentsRepository, type CardScopeRow } from './comments.repository.js';

const editors: BoardPolicy = { roles: ['ADMIN', 'MIEMBRO'], activeOnly: true };

function requireActiveCard(card: CardScopeRow, boardArchived: boolean): void {
  if (card.removed) throw missingBoard();
  if (boardArchived || card.listArchived || card.archived) {
    throw new ApiError(409, 'ARCHIVED', 'El recurso estǭ archivado');
  }
}

@Injectable()
export class CommentsService {
  constructor(
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(BoardEvents) private readonly events: BoardEvents,
    @Inject(CommentsRepository) private readonly comments: CommentsRepository,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  create(actor: AuthContext, cardId: string, input: CreateCommentDto): Promise<Comment> {
    return this.transactions.mutateResource(
      actor,
      (client) => this.comments.cardBoardId(client, cardId),
      editors,
      async (client, { board }) => {
        const source = await this.comments.locateCard(client, cardId);
        if (source?.boardId !== board.id_tablero) throw missingBoard();
        const [list] = await lockBoardLists(client, source.boardId, [source.listId]);
        if (!list) throw missingBoard();
        const card = await this.comments.lockCard(client, source);
        await this.sessions.assertActive(actor, client);
        if (!card) throw missingBoard();
        requireActiveCard(card, board.archivado);

        const comment = await this.comments.create(client, cardId, actor.sub, input.content);
        await this.events.append(client, actor, {
          boardId: card.boardId,
          cardId,
          action: 'COMMENT_CREATED',
          detail: 'Agreg�� un comentario.',
        });
        return comment;
      },
    );
  }
}
