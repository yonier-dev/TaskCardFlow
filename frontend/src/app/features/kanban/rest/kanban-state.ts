import { planChecklist } from './checklist-plan';
import { checklistChanged } from './checklist-draft';
import { checklistOperations } from './checklist-save';
import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { Session } from '../../../core/auth/session';
import { classifyApiError } from '../../../core/http/api-error';
import { isValidWip, LIST_NAME_MAX_LENGTH, ListDetails } from '../../../models/board-list';
import { CARD_TITLE_MAX_LENGTH, CardDetails } from '../../../models/card';
import { BoardRead } from '../../boards/rest/board-read';
import { BoardsState } from '../../boards/rest/boards-state';
import { CardDetail, KanbanListSummary, MoveCardDto, cardChanges, listChanges } from './kanban.dto';
import { LABEL_NAME_LIMIT, type BoardLabel, type LabelDetails } from '../../../models/card-collaboration';
import { labelChanges, type SelectorsDto } from './selectors.dto';
import { CardsHttp, CollaborationHttp, LabelsHttp, ListsHttp } from './kanban-http';

import { draftChanges, type CardDraft } from './card-draft';
import {
  executeCardSave,
  type SaveOperation,
  type SaveResult,
  type BatchSaveResult,
} from './card-save';

type Scope = { boardId: string; generation: number };
type Result = { saved: boolean; error?: string; review?: boolean };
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
  if (error instanceof HttpErrorResponse && error.status === 412) return 'Otra persona cambió los selectores. Revisa los valores actuales antes de reaplicar tu borrador.';
  if (error instanceof HttpErrorResponse && error.status === 428) return 'Se requiere una revisión vigente. Revisa los datos recargados antes de volver a aplicar.';
  if (failure.kind === 'unauthenticated') return 'La sesión terminó. Vuelve a iniciar sesión.';
  if (failure.kind === 'forbidden') return 'Tu rol ya no permite esta operación.';
  if (failure.kind === 'validation') return 'Revisa los datos del formulario.';
  if (failure.kind === 'conflict') {
    switch (failure.code) {
      case 'INVALID_RELATION': return 'Un responsable o una etiqueta ya no está disponible en este tablero.';
      case 'CHECKLIST_EXISTS':
        return 'Esta tarjeta ya tiene un checklist.';
      case 'STALE_SOURCE': return 'La tarjeta cambió de lista. Elige de nuevo desde el tablero actualizado.';
      case 'STALE_ANCHOR': return 'La posición cambió. Elige una posición en el tablero actualizado.';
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
  private readonly labels = inject(LabelsHttp);
  private readonly collaboration = inject(CollaborationHttp);
  private readonly scope = signal<Scope | null>(null);
  private readonly archivedRead = new BoardRead<readonly KanbanListSummary[]>();
  private readonly detailRead = new BoardRead<CardDetail>(this.session.profileRevision);
  private readonly archivedOpen = signal(false);
  private readonly cardId = signal<string | null>(null);
  private readonly mutation = signal<object | null>(null);
  readonly context = computed(() => {
    const scope = this.scope();
    const board = this.boards.context().data;
    return this.active(scope) && board?.board.id === scope?.boardId ? board : null;
  });
  readonly admin = computed(() => this.context()?.board.role === 'ADMIN');
  readonly canMove = computed(() => this.admin() && this.context()?.board.archived === false);
  readonly canEditCards = computed(() => this.admin() || this.context()?.board.role === 'MIEMBRO');
  readonly canReadArchived = this.canEditCards;
  readonly archived = computed(() => this.canReadArchived() ? this.archivedRead.value() : idle);
  readonly detail = computed(() => {
    if (!this.context()) return idle;
    const result = this.detailRead.value();
    const user = this.session.user();
    if (!result.data || !user || !this.detailRead.isOlderThan(this.session.profileRevision())) return result;
    return {
      ...result,
      data: {
        ...result.data,
        comments: result.data.comments.map((comment) =>
          comment.authorId === user.id ? { ...comment, authorName: user.name } : comment),
      },
    };
  });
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

  async saveCardDraft(
    original: CardDraft,
    draft: CardDraft,
  ): Promise<BatchSaveResult> {
    const scope = this.scope();
    const cardId = original.cardId;

    const failed = (error: string, review = false): BatchSaveResult => ({
      status: 'failed',
      confirmed: [],
      pending: [],
      error,
      review,
    });

    if (!scope || !this.active(scope) || this.saving()
      || !this.canEditCards() || !this.currentDetail(cardId)
      || draft.cardId !== cardId) {
      return failed('La tarjeta no está disponible para edición.');
    }

    if (!this.validCard(draft.details)) {
      return failed('Revisa el título y la descripción.');
    }

    const changes = draftChanges(original, draft);
    const operations: SaveOperation[] = [];

    const checklistPlan = planChecklist(
      original.checklist, draft.checklist,
    );

    if (changes.checklist && checklistChanged(
      original.checklist,
      this.detail().data?.checklist ?? null,
    )) {
      return failed(
        'El checklist ha cambiado. Revisa la tarjeta antes de continuar.',
        true,
      );
    }

    if (original.checklist && draft.checklist
      && original.checklist.id !== draft.checklist.id) {
      return failed(
        'Guarda la eliminación del checklist antes de crear otro.',
      );
    }

    if (checklistPlan.some(
      change => change.kind !== 'completeItem'
    ) && !this.admin()) {
      return failed('Tu rol no permite modificar el checklist.');
    }

    if (draft.checklist && (
      !validText(draft.checklist.name.trim(), 120)
      || draft.checklist.items.some(
        item => !item.description.trim()
          || !validText(item.description.trim())
      )
    )) {
      return failed('Revisa los datos del checklist.');
    }

    if (draft.comments.some(
      content => !content.trim() || !validText(content.trim())
    )) {
      return failed('Revisa los comentarios pendientes.');
    }

    if (changes.selectors) {
      const context = this.context();

      if (!this.admin() || !context) {
        return failed('Tu rol no permite modificar selectores.');
      }

      if (!/^[a-f0-9]{64}$/.test(original.revision)
        || this.detail().data?.card.selectorsVersion !== original.revision) {
        return {
          ...failed('Revisa los selectores actuales.', true),
          staleSelectors: true,
        };
      }

      if (draft.selectors.assigneeIds.some(
        id => !context.people.some(person => person.id === id))
        || draft.selectors.labelIds.some(
          id => !context.labels.some(label => label.id === id))) {
        return failed('Hay responsables o etiquetas no disponibles.', true);
      }
    }

    const write = async (
      request: Observable<unknown>,
    ): Promise<SaveResult> => {
      try {
        await firstValueFrom(request);
        return { saved: true };
      } catch (error) {
        const status = error instanceof HttpErrorResponse
          ? error.status : 0;

        return {
          saved: false,
          error: errorMessage(error),
          review: status === 0 || status >= 500
            || [403, 404, 409, 412, 428].includes(status),
          ...(status === 412 ? { staleSelectors: true } : {}),
        };
      }
    };

    if (Object.keys(changes.details).length) {
      operations.push({
        id: 'details',
        label: 'Título y descripción',
        execute: () => write(
          this.cards.edit(cardId, changes.details),
        ),
      });
    }

    if (changes.selectors) {
      operations.push({
        id: 'selectors',
        label: 'Selectores',
        execute: () => write(
          this.cards.replaceSelectors(
            cardId, original.revision, draft.selectors,
          ),
        ),
      });
    }

    operations.push(
      ...checklistOperations(
        cardId, checklistPlan, this.collaboration,
      ),
    );

    draft.comments.forEach((content, index) => {
      operations.push({
        id: `comment:${index}`,
        label: 'Publicar comentario',
        execute: () => write(
          this.collaboration.createComment(
            cardId, content.trim(),
          ),
        ),
      });
    });

    if (!operations.length) {
      return { status: 'saved', confirmed: [], pending: [] };
    }

    const mutation = {};
    this.mutation.set(mutation);

    const active = () => this.active(scope)
      && this.cardId() === cardId
      && this.mutation() === mutation;

    try {
      const batch = await executeCardSave(
        operations,
        () => Boolean(
          active()
          && this.canEditCards()
          && this.activeCard(cardId)
        ),
      );

      // No repetir creaciones ni comentarios de un lote parcial.
      const result: BatchSaveResult =
        batch.status !== 'saved' && batch.confirmed.length > 0
          ? { ...batch, review: true }
          : batch;

      if (!this.active(scope)) return result;

      this.archivedRead.reset();

      try {
        await this.boards.reconcileContents(
          scope.boardId, scope.generation,
        );

        if (active() && this.activeCard(cardId)) {
          this.detailRead.reset(true);
          await this.openDetail(cardId);
        }

        if (this.active(scope)
          && this.archivedOpen() && this.canReadArchived()) {
          await this.openArchived();
        }

        const detail = this.detail();

        if (!active() || !this.context()
          || detail.loading || detail.error
          || detail.data?.card.id !== cardId) {
          return {
            ...result,
            review: true,
            staleSelectors: false,
            error: result.error
              ?? 'Recarga la tarjeta antes de continuar.',
          };
        }

        return result;
      } catch {
        return {
          ...result,
          review: true,
          staleSelectors: false,
          error: result.error
            ?? 'No se pudo actualizar la vista de la tarjeta.',
        };
      }
    } finally {
      if (this.mutation() === mutation) {
        this.mutation.set(null);
      }
    }
  }

  moveCard(cardId: string, move: MoveCardDto): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.canMove() || this.saving()) return Promise.resolve(ignored);
    const source = this.activeList(move.sourceId);
    const destination = this.activeList(move.destinationId);
    const activeCards = source?.cards.filter((card) => !card.archived) ?? [];
    const index = activeCards.findIndex((card) => card.id === cardId);
    if (!source || source.archived || !destination || destination.archived || index < 0) {
      return Promise.resolve({ saved: false, review: true, error: 'La tarjeta o la lista ya no está disponible.' });
    }
    if (move.beforeId !== null && (move.beforeId === cardId && source !== destination
      || !destination.cards.some((card) => card.id === move.beforeId && !card.archived))) {
      return Promise.resolve({ saved: false, review: true, error: 'La posición ya no está disponible.' });
    }
    if (source === destination && (move.beforeId === cardId || move.beforeId === (activeCards[index + 1]?.id ?? null))) {
      return Promise.resolve({ saved: true });
    }
    if (source !== destination && destination.wip?.full) {
      return Promise.resolve({ saved: false, error: 'Límite alcanzado. La lista ya no admite más tarjetas.' });
    }
    // EP-11 replaces the whole snapshot, including catalogs and permissions. Mixing EP-24
    // rows into an older EP-11 can duplicate cards after concurrent moves in other lists.
    return this.save(scope, this.cards.move(cardId, move), true);
  }

  removeCard(cardId: string): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.admin() || !this.activeCard(cardId)) return Promise.resolve(ignored);
    return this.save(scope, this.cards.remove(cardId));
  }

  replaceSelectors(cardId: string, revision: string, data: SelectorsDto): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.admin() || !this.activeCard(cardId) || this.cardId() !== cardId) return Promise.resolve(ignored);
    if (!/^[a-f0-9]{64}$/.test(revision)) {
      return Promise.resolve({ saved: false, review: true, error: 'Recarga el detalle para obtener una revisión válida.' });
    }
    const context = this.context()!;
    if (data.assigneeIds.some((id) => !context.people.some((person) => person.id === id))
      || data.labelIds.some((id) => !context.labels.some((label) => label.id === id))) {
      return Promise.resolve({ saved: false, review: true, error: 'Revisa los responsables y etiquetas que ya no están disponibles.' });
    }
    return this.save(scope, this.cards.replaceSelectors(cardId, revision, data), true);
  }

  saveLabel(data: LabelDetails, original?: BoardLabel): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.admin() || (original && !this.context()?.labels.some(({ id }) => id === original.id))) {
      return Promise.resolve(ignored);
    }
    const canonical = { name: data.name.trim(), color: data.color.toUpperCase() };
    if (!validText(canonical.name, LABEL_NAME_LIMIT) || !/^#[0-9A-F]{6}$/.test(canonical.color)) {
      return Promise.resolve({ saved: false, error: 'Introduce un nombre de hasta 80 caracteres y un color hexadecimal de seis dígitos.' });
    }
    const changes = original && labelChanges(original, canonical);
    if (changes && !Object.keys(changes).length) return Promise.resolve({ saved: true });
    return this.save(scope, original ? this.labels.edit(original.id, changes!) : this.labels.create(scope.boardId, canonical), true);
  }

  removeLabel(id: string): Promise<Result> {
    const scope = this.scope();
    if (!scope || !this.admin() || !this.context()?.labels.some((label) => label.id === id)) return Promise.resolve(ignored);
    return this.save(scope, this.labels.remove(id), true);
  }

  // EP29: Crear checklist
  createChecklist(cardId: string, name: string): Promise<Result> {
    const scope = this.scope();
    const detail = this.currentDetail(cardId);
    const text = name.trim();

    if (!scope || !this.admin() || !detail || detail.checklist) {
      return Promise.resolve(ignored);
    }

    if (!validText(text, 120)) {
      return Promise.resolve({
        saved: false,
        error: 'Introduce un nombre de hasta 120 caracteres.',
      });
    }

    return this.save(
      scope,
      this.collaboration.createChecklist(cardId, text),
      true,
    );
  }

  // EP30: Renombrar checklist
  renameChecklist(cardId: string, checklistId: string, name: string): Promise<Result> {
    const scope = this.scope();
    const checklist = this.currentDetail(cardId)?.checklist;
    const text = name.trim();

    if (!scope || !this.admin() || checklist?.id !== checklistId) {
      return Promise.resolve(ignored);
    }

    if (!validText(text, 120)) {
      return Promise.resolve({
        saved: false,
        error: 'Introduce un nombre de hasta 120 caracteres.',
      });
    }

    if (checklist.name === text) {
      return Promise.resolve({ saved: true });
    }

    return this.save(
      scope,
      this.collaboration.renameChecklist(checklistId, text),
      true,
    );
  }

  // EP31: Eliminar checklist
  removeChecklist(cardId: string, checklistId: string): Promise<Result> {
    const scope = this.scope();
    const checklist = this.currentDetail(cardId)?.checklist;

    if (!scope || !this.admin() || checklist?.id !== checklistId) {
      return Promise.resolve(ignored);
    }

    return this.save(
      scope,
      this.collaboration.removeChecklist(checklistId),
      true,
    );
  }

  // EP32: Crear item
  createItem(cardId: string, checklistId: string, description: string): Promise<Result> {
    const scope = this.scope();
    const checklist = this.currentDetail(cardId)?.checklist;
    const text = description.trim();

    if (!scope || !this.admin() || checklist?.id !== checklistId) {
      return Promise.resolve(ignored);
    }

    if (!text || !validText(text)) {
      return Promise.resolve({
        saved: false,
        error: 'Introduce una descripcion valida.',
      });
    }

    return this.save(
      scope,
      this.collaboration.createItem(checklistId, text),
      true,
    );
  }

  // EP33: Editar item
  editItem(cardId: string, itemId: string, description: string): Promise<Result> {
    const scope = this.scope();
    const item = this.currentDetail(cardId)?.checklist?.items
      .find((entry) => entry.id === itemId);
    const text = description.trim();

    if (!scope || !this.admin() || !item) {
      return Promise.resolve(ignored);
    }

    if (!text || !validText(text)) {
      return Promise.resolve({
        saved: false,
        error: 'Introduce una descripcion valida.',
      });
    }

    if (item.description === text) {
      return Promise.resolve({ saved: true });
    }

    return this.save(
      scope,
      this.collaboration.editItem(itemId, text),
      true,
    );
  }

  // EP34: Cambiar estado del item
  setItemCompleted(cardId: string, itemId: string, completed: boolean): Promise<Result> {
    const scope = this.scope();
    const item = this.currentDetail(cardId)?.checklist?.items
      .find((entry) => entry.id === itemId);

    if (!scope || !this.canEditCards() || !item) {
      return Promise.resolve(ignored);
    }

    if (item.completed === completed) {
      return Promise.resolve({ saved: true });
    }

    return this.save(
      scope,
      this.collaboration.setItemCompleted(itemId, completed),
      true,
    );
  }

  // EP35: Eliminar item
  removeItem(cardId: string, itemId: string): Promise<Result> {
    const scope = this.scope();
    const item = this.currentDetail(cardId)?.checklist?.items
      .find((entry) => entry.id === itemId);

    if (!scope || !this.admin() || !item) {
      return Promise.resolve(ignored);
    }

    return this.save(
      scope,
      this.collaboration.removeItem(itemId),
      true,
    );
  }

  // EP36: Publicar comentario
  createComment(cardId: string, content: string): Promise<Result> {
    const scope = this.scope();
    const text = content.trim();

    if (!scope || !this.canEditCards() || !this.currentDetail(cardId)) {
      return Promise.resolve(ignored);
    }

    if (!text || !validText(text)) {
      return Promise.resolve({
        saved: false,
        error: 'Introduce un comentario valido.',
      });
    }

    return this.save(
      scope,
      this.collaboration.createComment(cardId, text),
      true,
    );
  }

  private currentDetail(cardId: string): CardDetail | null {
    const detail = this.detail().data;

    if (
      this.saving()
      || !this.activeCard(cardId)
      || this.cardId() !== cardId
      || detail?.card.id !== cardId
    ) {
      return null;
    }

    return detail;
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

  private async save(scope: Scope, request: Observable<unknown>, refreshDetail = false): Promise<Result> {
    return this.saveRequests(scope, [() => request], refreshDetail);
  }

  private async saveRequests(
    scope: Scope,
    requests: readonly (() => Observable<unknown>)[],
    refreshDetail = false,
  ): Promise<Result> {
    if (this.saving()) return ignored;
    const mutation = {};
    this.mutation.set(mutation);
    let result: Result;
    try {
      for (const request of requests) {
        if (!this.active(scope)) {
          if (this.mutation() === mutation) this.mutation.set(null);
          return ignored;
        }
        await firstValueFrom(request());
      }
      result = { saved: true };
    } catch (error) {
      const status = error instanceof HttpErrorResponse ? error.status : 0;
      result = { saved: false, error: errorMessage(error),
        ...(refreshDetail && (status === 0 || status >= 500 || [409, 412, 428].includes(status)) ? { review: true } : {}),
      };
    }

    try {
      if (!this.active(scope)) return ignored;
      const detailId = refreshDetail ? this.cardId() : null;
      if (detailId) this.detailRead.reset();
      this.archivedRead.reset();
      await this.boards.reconcileContents(scope.boardId, scope.generation);
      if (!this.active(scope)) return ignored;
      if (detailId && this.cardId() === detailId && this.activeCard(detailId)) await this.openDetail(detailId);
      if (this.archivedOpen() && this.canReadArchived()) await this.openArchived();
      return this.active(scope) ? result : ignored;
    } finally {
      if (this.mutation() === mutation) this.mutation.set(null);
    }
  }
}
