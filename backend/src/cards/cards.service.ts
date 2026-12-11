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
        try {
          // Diferir la unicidad de posiciones mientras se reasignan consecutivamente.
          await client.query("SET CONSTRAINTS uq_tarjetas_lista_posicion DEFERRED");

          const source = await this.cards.locate(client, cardId);
          if (!source || source.boardId !== boardId) throw missingBoard();
          // La tarjeta debe encontrarse aún en la lista de origen declarada.
          if (source.listId !== input.sourceId) {
            throw new ApiError(
              409,
              'STALE_SOURCE',
              'La tarjeta ya no pertenece a la lista de origen',
            );
          }

          const listIds =
            input.sourceId === input.destinationId
              ? [input.sourceId]
              : [input.sourceId, input.destinationId];
          const lists = await lockBoardLists(client, boardId, listIds);
          await this.sessions.assertActive(actor, client);

          const sourceList = lists.find((l) => l.id === input.sourceId);
          const destList = lists.find((l) => l.id === input.destinationId);
          if (!sourceList || !destList) throw missingBoard();
          if (sourceList.archived)
            throw new ApiError(409, 'ARCHIVED', 'La lista de origen está archivada');
          if (destList.archived)
            throw new ApiError(409, 'ARCHIVED', 'La lista de destino está archivada');

          // Bloquear las tarjetas activas de las listas afectadas para reordenar de forma consistente.
          const cards = await this.cards.lockCardsInLists(client, boardId, listIds);

          const sourceCard = cards.find((c) => c.id === cardId);
          if (!sourceCard) throw missingBoard();

          // Autoancla dentro de la misma lista: solicitud sin cambios.
          if (input.beforeId === cardId && input.sourceId === input.destinationId) {
            return this.buildMoveResult(
              client,
              boardId,
              input.sourceId,
              input.destinationId,
            );
          }

          // Validar la ancla: debe ser una tarjeta activa del destino (o null = final).
          let insertBeforePosition: number | null = null;
          if (input.beforeId !== null) {
            if (input.beforeId === cardId && input.sourceId !== input.destinationId) {
              throw new ApiError(409, 'STALE_ANCHOR', 'La ancla no es válida');
            }
            const anchor = cards.find(
              (c) => c.id === input.beforeId && c.listId === input.destinationId,
            );
            if (!anchor)
              throw new ApiError(409, 'STALE_ANCHOR', 'La ancla no es válida');
            insertBeforePosition = anchor.position;
          }

          const sameList = input.sourceId === input.destinationId;

          // WIP: una entrada a otra lista consume cupo del destino; el reorden interno no.
          if (!sameList) {
            const destActiveCount = cards.filter(
              (c) => c.listId === input.destinationId,
            ).length;
            if (listWip(destList, destActiveCount).full) {
              throw new ApiError(
                409,
                'WIP_FULL',
                'La lista alcanzó su límite WIP',
                'destinationId',
              );
            }
          }

          // Orden original de IDs por lista, para detectar cambios efectivos.
          const originalOrder = new Map<string, string[]>();
          for (const listId of listIds)
            originalOrder.set(
              listId,
              cards.filter((c) => c.listId === listId).map((c) => c.id),
            );

          // Construir el nuevo orden por lista: quitar de origen e insertar en destino.
          const byList = new Map<string, typeof cards>();
          for (const listId of listIds)
            byList.set(
              listId,
              cards.filter((c) => c.listId === listId),
            );
          const sourceSet = byList.get(input.sourceId)!;
          const sourceIndex = sourceSet.findIndex((c) => c.id === cardId);
          if (sourceIndex === -1) throw missingBoard();
          const [moved] = sourceSet.splice(sourceIndex, 1);

          const destSet = byList.get(input.destinationId)!;
          if (insertBeforePosition === null) {
            destSet.push(moved);
          } else {
            const anchorIndex = destSet.findIndex(
              (c) => c.position === insertBeforePosition,
            );
            if (anchorIndex === -1) throw missingBoard();
            destSet.splice(anchorIndex, 0, moved);
          }

          // Detectar si el movimiento produce un cambio efectivo respecto al estado actual.
          const changed =
            JSON.stringify(sourceSet.map((c) => c.id)) !==
              JSON.stringify(originalOrder.get(input.sourceId)) ||
            (input.sourceId !== input.destinationId &&
              JSON.stringify(destSet.map((c) => c.id)) !==
                JSON.stringify(originalOrder.get(input.destinationId)));

          if (!changed) {
            // Solicitud sin cambios: ni escrituras ni eventos.
            const result = await this.buildMoveResult(
              client,
              boardId,
              input.sourceId,
              input.destinationId,
            );
            return result;
          }

          // Reasignar posiciones consecutivas dentro de cada lista afectada.
          if (input.sourceId === input.destinationId) {
            // Reorden interno: una sola lista, actualizar todas las posiciones.
            let position = 0;
            for (const c of sourceSet) {
              await this.cards.setPosition(
                client,
                c.id,
                boardId,
                c.listId,
                input.sourceId,
                position,
              );
              position++;
            }
          } else {
            // Movimiento entre listas: actualizar origen y destino por separado.
            let position = 0;
            for (const c of sourceSet) {
              await this.cards.setPosition(
                client,
                c.id,
                boardId,
                c.listId,
                input.sourceId,
                position,
              );
              position++;
            }
            position = 0;
            for (const c of destSet) {
              await this.cards.setPosition(
                client,
                c.id,
                boardId,
                c.listId,
                input.destinationId,
                position,
              );
              position++;
            }
          }

          const action = sameList ? 'CARD_REORDERED' : 'CARD_MOVED';
          await this.events.append(client, actor, {
            boardId,
            cardId,
            action,
            detail: sameList ? 'Reordenó una tarjeta.' : 'Movió una tarjeta.',
          });

          return this.buildMoveResult(
            client,
            boardId,
            input.sourceId,
            input.destinationId,
          );
        } catch (error) {
          throw error;
        }
      },
    );
  }

  private async buildMoveResult(
    client: PoolClient,
    boardId: string,
    sourceId: string,
    destinationId: string,
  ): Promise<{ lists: { listId: string; cards: Card[]; wip: Wip }[] }> {
    const allCards = await projectCards(client, boardId);
    const listIds = sourceId === destinationId ? [sourceId] : [sourceId, destinationId];
    const lists = await lockBoardLists(client, boardId, listIds);
    const byId = new Map(lists.map((l) => [l.id, l]));
    const ordered = sourceId === destinationId ? [sourceId] : [sourceId, destinationId];
    const result = {
      lists: ordered.map((listId) => {
        const list = byId.get(listId)!;
        const cards = allCards.filter((c) => c.listId === listId);
        return {
          listId: list.id,
          cards,
          wip: listWip(list, cards.length),
        };
      }),
    };
    return result;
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
