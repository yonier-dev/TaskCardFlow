import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { ApiError } from '../auth/auth-http.js';
import { SessionService } from '../auth/session.service.js';
import type { AuthContext } from '../auth/token.service.js';
import { missingBoard, type BoardPolicy } from '../common/board-access.js';
import { BoardEvents } from '../common/board-events.js';
import { BoardTransactions } from '../common/board-transactions.js';
import { projectCardDetail } from '../common/card-detail-projection.js';
import { projectCards, selectorsVersion, type Card } from '../common/card-projection.js';
import { maxPgInteger } from '../common/http-input.js';
import { listWip, type Wip } from '../common/kanban-projection.js';
import { lockBoardLists } from '../common/list-projection.js';
import type { CreateCardDto, EditCardDto, MoveCardDto } from './cards.dto.js';
import { CardsRepository, type CardScopeRow } from './cards.repository.js';
import type { SelectorsDto } from './selectors.dto.js';

const readers: BoardPolicy = {
  roles: ['ADMIN', 'MIEMBRO', 'OBSERVADOR'],
  activeOnly: false,
};
const editors: BoardPolicy = { roles: ['ADMIN', 'MIEMBRO'], activeOnly: false };
const admins: BoardPolicy = { roles: ['ADMIN'], activeOnly: true };

function requireActiveCard(card: CardScopeRow, boardArchived: boolean): void {
  if (card.removed) throw missingBoard();
  if (boardArchived || card.listArchived || card.archived)
    throw new ApiError(409, 'ARCHIVED', 'El recurso está archivado');
}

async function projectedCard(
  client: PoolClient,
  boardId: string,
  cardId: string,
) {
  const [card] = await projectCards(client, boardId, cardId);
  if (!card) throw missingBoard();
  return card;
}

@Injectable()
export class CardsService {
  constructor(
    @Inject(BoardTransactions) private readonly transactions: BoardTransactions,
    @Inject(BoardEvents) private readonly events: BoardEvents,
    @Inject(CardsRepository) private readonly cards: CardsRepository,
    @Inject(SessionService) private readonly sessions: SessionService,
  ) {}

  detail(actor: AuthContext, cardId: string) {
    return this.transactions.read(actor, async (client) => {
      const source = await this.cards.locate(client, cardId);
      if (!source) throw missingBoard();
      const { board } = await this.transactions.scope(
        client,
        source.boardId,
        actor,
        readers,
      );
      requireActiveCard(source, board.archivado);
      const card = await projectedCard(client, source.boardId, cardId);
      return projectCardDetail(client, card);
    });
  }

  create(actor: AuthContext, listId: string, input: CreateCardDto) {
    return this.transactions.mutateResource(
      actor,
      (client) => this.cards.listBoardId(client, listId),
      { ...editors, activeOnly: true },
      async (client, { board }) => {
        const boardId = board.id_tablero;
        const [list] = await lockBoardLists(client, boardId, [listId]);
        await this.sessions.assertActive(actor, client);
        if (!list) throw missingBoard();
        if (list.archived)
          throw new ApiError(409, 'ARCHIVED', 'La lista está archivada');
        const { activeCount, nextPosition } = await this.cards.occupancy(
          client,
          boardId,
          listId,
        );
        if (listWip(list, activeCount).full)
          throw new ApiError(409, 'WIP_FULL', 'La lista alcanzó su límite WIP');
        if (nextPosition > maxPgInteger)
          throw new ApiError(
            409,
            'POSITION_LIMIT',
            'Se alcanzó el límite de posiciones',
          );

        const cardId = await this.cards.create(
          client,
          boardId,
          listId,
          nextPosition,
          input,
        );
        await this.events.append(client, actor, {
          boardId,
          cardId,
          action: 'CARD_CREATED',
          detail: 'Creó una tarjeta.',
        });
        return projectedCard(client, boardId, cardId);
      },
    );
  }

  edit(actor: AuthContext, cardId: string, input: EditCardDto) {
    return this.mutateCard(
      actor,
      cardId,
      editors,
      async (client, card, boardArchived) => {
        requireActiveCard(card, boardArchived);
        const change: EditCardDto = {};
        if (input.title !== undefined && input.title !== card.title)
          change.title = input.title;
        if (
          input.description !== undefined &&
          input.description !== card.description
        )
          change.description = input.description;
        if (change.title !== undefined || change.description !== undefined) {
          await this.cards.edit(client, card, change);
          await this.events.append(client, actor, {
            boardId: card.boardId,
            cardId,
            action: 'CARD_UPDATED',
            detail: 'Editó una tarjeta.',
          });
        }
        return projectedCard(client, card.boardId, cardId);
      },
    );
  }

  replaceSelectors(
    actor: AuthContext,
    cardId: string,
    revision: string,
    input: SelectorsDto,
  ) {
    return this.mutateCard(
      actor,
      cardId,
      { ...admins, activeOnly: false },
      async (client, card, boardArchived) => {
        requireActiveCard(card, boardArchived);
        const current = await projectedCard(client, card.boardId, cardId);
        if (revision !== current.selectorsVersion)
          throw new ApiError(
            412,
            'STALE_EDIT',
            'La revisión de los selectores cambió',
          );
        const next = selectorsVersion(
          cardId,
          input.assigneeIds,
          input.labelIds,
          input.dueDate,
          input.priority,
        );
        if (next === revision) return current;

        await this.cards.replaceSelectors(client, current, card.boardId, input);
        await this.events.append(client, actor, {
          boardId: card.boardId,
          cardId,
          action: 'SELECTORS_UPDATED',
          detail: 'Actualizó los selectores de una tarjeta.',
        });
        return projectedCard(client, card.boardId, cardId);
      },
    );
  }

  remove(actor: AuthContext, cardId: string) {
    return this.mutateCard(
      actor,
      cardId,
      admins,
      async (client, card, boardArchived) => {
        // Once removed, the active board remains the scope for an authorized retry.
        if (card.removed) return;
        requireActiveCard(card, boardArchived);
        await this.cards.remove(client, card);
        await this.events.append(client, actor, {
          boardId: card.boardId,
          cardId,
          action: 'CARD_REMOVED',
          detail: 'Retiró una tarjeta.',
        });
      },
    );
  }

  move(actor: AuthContext, cardId: string, input: MoveCardDto) {
    return this.transactions.mutateResource(
      actor,
      (client) => this.cards.boardId(client, cardId),
      { ...admins, activeOnly: true },
      async (client, { board }) => {
        const boardId = board.id_tablero;
        const source = await this.cards.locate(client, cardId);
        if (!source || source.boardId !== boardId || source.removed)
          throw missingBoard();
        if (source.listId !== input.sourceId)
          throw new ApiError(
            409,
            'STALE_SOURCE',
            'La tarjeta ya no pertenece a la lista de origen',
          );
        requireActiveCard(source, board.archivado);

        const sameList = input.sourceId === input.destinationId;
        const listIds = sameList
          ? [input.sourceId]
          : [input.sourceId, input.destinationId];
        const lists = await lockBoardLists(client, boardId, listIds);
        await this.sessions.assertActive(actor, client);
        const destination = lists.find(({ id }) => id === input.destinationId);
        if (!destination) throw missingBoard();
        if (destination.archived)
          throw new ApiError(
            409,
            'ARCHIVED',
            'La lista de destino está archivada',
          );

        const cards = await this.cards.lockCardsInLists(
          client,
          boardId,
          listIds,
        );
        const sourceCards = cards.filter(
          ({ listId }) => listId === input.sourceId,
        );
        const moved = sourceCards.find(({ id }) => id === cardId);
        if (!moved) throw missingBoard();

        const result = () =>
          this.buildMoveResult(client, boardId, listIds, lists);
        if (sameList && input.beforeId === cardId) return result();

        const remaining = sourceCards.filter(({ id }) => id !== cardId);
        const destinationCards = sameList
          ? remaining
          : cards.filter(({ listId }) => listId === input.destinationId);
        const insertionIndex =
          input.beforeId === null
            ? destinationCards.length
            : destinationCards.findIndex(
                ({ id, archived }) => !archived && id === input.beforeId,
              );
        if (insertionIndex === -1)
          throw new ApiError(409, 'STALE_ANCHOR', 'El ancla no es válida');
        const activeDestinationCount = destinationCards.filter(
          ({ archived }) => !archived,
        ).length;
        if (!sameList && listWip(destination, activeDestinationCount).full)
          throw new ApiError(
            409,
            'WIP_FULL',
            'La lista alcanzó su límite WIP',
            'destinationId',
          );

        destinationCards.splice(insertionIndex, 0, moved);
        if (sameList) {
          const before = sourceCards.filter(({ archived }) => !archived);
          const after = destinationCards.filter(({ archived }) => !archived);
          if (before.every((card, index) => card.id === after[index].id))
            return result();
        }

        const orders = sameList
          ? [{ listId: input.destinationId, cards: destinationCards }]
          : [
              { listId: input.sourceId, cards: remaining },
              { listId: input.destinationId, cards: destinationCards },
            ];
        if (
          orders.some(({ cards: ordered }) => ordered.length - 1 > maxPgInteger)
        )
          throw new ApiError(
            409,
            'POSITION_LIMIT',
            'Se agotaron las posiciones de la lista',
          );

        await client.query(
          'SET CONSTRAINTS uq_tarjetas_lista_posicion DEFERRED',
        );
        for (const { listId, cards: ordered } of orders) {
          for (const [position, card] of ordered.entries()) {
            if (card.listId === listId && card.position === position) continue;
            await this.cards.setPosition(
              client,
              card.id,
              boardId,
              card.listId,
              listId,
              position,
            );
          }
        }

        await this.events.append(client, actor, {
          boardId,
          cardId,
          action: sameList ? 'CARD_REORDERED' : 'CARD_MOVED',
          detail: sameList ? 'Reordenó una tarjeta.' : 'Movió una tarjeta.',
        });
        return result();
      },
    );
  }

  private async buildMoveResult(
    client: PoolClient,
    boardId: string,
    listIds: readonly string[],
    lists: Awaited<ReturnType<typeof lockBoardLists>>,
  ): Promise<{ lists: { listId: string; cards: Card[]; wip: Wip }[] }> {
    const allCards = await projectCards(client, boardId);
    return {
      lists: listIds.map((listId) => {
        const list = lists.find(({ id }) => id === listId)!;
        const cards = allCards.filter((card) => card.listId === listId);
        return { listId, cards, wip: listWip(list, cards.length) };
      }),
    };
  }

  private mutateCard<T>(
    actor: AuthContext,
    cardId: string,
    policy: BoardPolicy,
    operation: (
      client: PoolClient,
      card: CardScopeRow,
      boardArchived: boolean,
    ) => Promise<T>,
  ): Promise<T> {
    return this.transactions.mutateResource(
      actor,
      (client) => this.cards.boardId(client, cardId),
      policy,
      async (client, { board }) => {
        const source = await this.cards.locate(client, cardId);
        if (source?.boardId !== board.id_tablero) throw missingBoard();
        const [list] = await lockBoardLists(client, source.boardId, [
          source.listId,
        ]);
        if (!list) throw missingBoard();
        const card = await this.cards.lockCard(client, source);
        await this.sessions.assertActive(actor, client);
        if (!card) throw missingBoard();
        return operation(client, card, board.archivado);
      },
    );
  }
}
