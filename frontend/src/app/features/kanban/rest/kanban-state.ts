import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { Session } from '../../../core/auth/session';
import { classifyApiError } from '../../../core/http/api-error';
import { isValidWip, LIST_NAME_MAX_LENGTH, ListDetails } from '../../../models/board-list';
import { CARD_TITLE_MAX_LENGTH, CardDetails } from '../../../models/card';
import { BoardRead } from '../../boards/rest/board-read';
import { BoardsState } from '../../boards/rest/boards-state';
import { CardDetail, KanbanListSummary, cardChanges, listChanges } from './kanban.dto';
import { CardsHttp, ListsHttp } from './kanban-http';

type Scope = { boardId: string; generation: number };
type Result = { saved: boolean; error?: string };
const ignored: Result = { saved: false };
const unavailable = 'El recurso no está disponible.';
const readError = 'No se pudieron cargar los datos. Vuelve a intentarlo.';
const idle = { data: null, loading: false, error: '' };

export function validText(text: string, maximum?: number): boolean {
  return (maximum === undefined || (text.length > 0 && text.length <= maximum))
    && !/[\u0000\uD800-\uDFFF]/u.test(text);
}

function errorMessage(error: unknown): string {
  const failure = classifyApiError(error);
  if (error instanceof HttpErrorResponse && error.status === 404) return unavailable;
  if (failure.kind === 'forbidden') return 'Tu rol ya no permite esta operación.';
  if (failure.kind === 'validation') return 'Revisa los datos del formulario.';
  if (failure.kind === 'conflict') {
    switch (failure.code) {
      case 'WIP_FULL': return 'Límite alcanzado. La lista ya no admite más tarjetas.';
      case 'ARCHIVED': return 'El recurso está archivado.';
      case 'ALREADY_IN_STATE': return 'La lista ya se encuentra en ese estado.';
      case 'POSITION_LIMIT': return 'Se alcanzó el límite de posiciones.';
    }
  }
  return 'No se pudo confirmar el cambio. Revisa el tablero antes de volver a intentarlo.';
}

@Injectable()
export class KanbanState {
  private readonly session = inject(Session);
  private readonly boards = inject(BoardsState);
  private readonly lists = inject(ListsHttp);
  private readonly cards = inject(CardsHttp);
  private readonly scope = signal<Scope | null>(null);
  private readonly archivedRead = new BoardRead<readonly KanbanListSummary[]>();
  private readonly detailRead = new BoardRead<CardDetail>();
  private readonly archivedOpen = signal(false);
  private readonly cardId = signal<string | null>(null);
  private readonly mutation = signal<object | null>(null);
  readonly context = computed(() => {
    const scope = this.scope();
    const board = this.boards.context().data;
    return this.active(scope) && board?.board.id === scope?.boardId ? board : null;
  });
  readonly admin = computed(() => this.context()?.board.role === 'ADMIN');
  readonly canEditCards = computed(() => this.admin() || this.context()?.board.role === 'MIEMBRO');
  readonly canReadArchived = this.canEditCards;
  readonly archived = computed(() => this.canReadArchived() ? this.archivedRead.value() : idle);
  readonly detail = computed(() => this.context() ? this.detailRead.value() : idle);
  readonly saving = computed(() => this.active(this.scope()) && this.mutation() !== null);

  open(boardId: string, generation: number): () => void {
    const scope = { boardId, generation };
    this.scope.set(scope);
    return () => {
      if (this.scope() !== scope) return;
      this.scope.set(null);
      this.closeArchived();
      this.closeDetail();
      this.mutation.set(null);
    };
  }

  openArchived(): Promise<void> {
    const scope = this.scope();
    if (!scope || !this.canReadArchived()) return Promise.resolve();
    this.archivedOpen.set(true);
    return this.archivedRead.load(this.lists.archived(scope.boardId),
      () => this.active(scope) && this.archivedOpen() && this.canReadArchived(),
      (error) => this.readFailure(scope, error));
  }

  closeArchived(): void {
    this.archivedOpen.set(false);
    this.archivedRead.reset();
  }

  openDetail(id: string): Promise<void> {
    const scope = this.scope();
    if (!scope || !this.activeCard(id)) return Promise.resolve();
    if (this.cardId() !== id) this.closeDetail();
    this.cardId.set(id);
    return this.detailRead.load(this.cards.detail(id),
      () => this.active(scope) && this.cardId() === id && !!this.activeCard(id),
      (error) => this.readFailure(scope, error));
  }

  closeDetail(): void {
    this.cardId.set(null);
    this.detailRead.reset();
  }

  createList(data: ListDetails): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.admin() || !this.validList(data)) return Promise.resolve(ignored);
    return this.save(scope, this.lists.create(scope.boardId, data));
  }

  editList(original: KanbanListSummary, data: ListDetails): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.admin() || !this.activeList(original.id) || !this.validList(data)) return Promise.resolve(ignored);
    const changes = listChanges(original, data);
    return Object.keys(changes).length ? this.save(scope, this.lists.edit(original.id, changes)) : Promise.resolve({ saved: true });
  }

  archiveList(listId: string, archived: boolean): Promise<Result> {
    const scope = this.scope();
    const list = archived ? this.activeList(listId) : this.archived().data?.find((entry) => entry.id === listId);
    if (!scope || !this.admin() || !list) return Promise.resolve(ignored);
    return this.save(scope, this.lists.archive(listId, archived));
  }

  createCard(listId: string, data: CardDetails): Promise<Result> {
    const scope = this.scope();
    const wip = this.activeList(listId)?.wip;
    if (!scope || !this.canEditCards() || !wip || !this.validCard(data)) return Promise.resolve(ignored);
    if (wip.full) return Promise.resolve({ saved: false, error: 'Límite alcanzado. La lista ya no admite más tarjetas.' });
    return this.save(scope, this.cards.create(listId, data));
  }

  editCard(cardId: string, original: CardDetails, data: CardDetails): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.canEditCards() || !this.activeCard(cardId) || !this.validCard(data)) return Promise.resolve(ignored);
    const changes = cardChanges(original, data);
    return Object.keys(changes).length ? this.save(scope, this.cards.edit(cardId, changes)) : Promise.resolve({ saved: true });
  }

  removeCard(cardId: string): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.admin() || !this.activeCard(cardId)) return Promise.resolve(ignored);
    return this.save(scope, this.cards.remove(cardId));
  }

  private active(scope: Scope | null): boolean {
    return !!scope && this.scope() === scope && this.session.currentGeneration() === scope.generation;
  }

  private activeList(id: string) {
    return this.context()?.lists.find((list) => list.id === id);
  }

  private activeCard(id: string) {
    return this.context()?.lists.some((list) => list.cards.some((card) => card.id === id));
  }

  private validList(data: ListDetails): boolean {
    return validText(data.name, LIST_NAME_MAX_LENGTH) && isValidWip(data.wipLimit);
  }

  private validCard(data: CardDetails): boolean {
    return validText(data.title, CARD_TITLE_MAX_LENGTH) && (data.description === null || validText(data.description));
  }

  private readFailure(scope: Scope, error: unknown): string {
    if (error instanceof HttpErrorResponse && [403, 404, 409].includes(error.status)) {
      void this.boards.reconcileContents(scope.boardId, scope.generation);
      return error.status === 404 ? unavailable : errorMessage(error);
    }
    return readError;
  }

  private async save(scope: Scope, request: Observable<unknown>): Promise<Result> {
    if (this.saving()) return ignored;
    const mutation = {};
    this.mutation.set(mutation);
    let result: Result;
    try {
      await firstValueFrom(request);
      result = { saved: true };
    } catch (error) {
      result = { saved: false, error: errorMessage(error) };
    }

    try {
      const refresh = this.boards.reconcileContents(scope.boardId, scope.generation);
      if (!this.active(scope)) {
        void refresh;
        return ignored;
      }
      this.archivedRead.reset();
      await refresh;
      if (!this.active(scope)) return ignored;
      if (this.archivedOpen() && this.canReadArchived()) await this.openArchived();
      return this.active(scope) ? result : ignored;
    } finally {
      if (this.mutation() === mutation) this.mutation.set(null);
    }
  }
}
