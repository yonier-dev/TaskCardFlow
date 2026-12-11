import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { Session } from '../../../core/auth/session';
import { classifyApiError } from '../../../core/http/api-error';
import type { BoardMember, BoardRole, BoardSummary } from '../../../models/board';
import type { BoardActivityDto, BoardContext, BoardMetricsDto } from './board.dto';
import { BoardRead } from './board-read';
import { BoardsHttp } from './boards-http';

const noAccess = 'El tablero no está disponible.';
const readError = 'No se pudieron cargar los datos. Vuelve a intentarlo.';
const idle = { data: null, loading: false, error: '' };
type Result = { saved: boolean; error?: string; board?: BoardSummary };
const ignored: Result = { saved: false };

function status(error: unknown): number | undefined {
  return error instanceof HttpErrorResponse ? error.status : undefined;
}

function writeError(error: unknown, missing: string): string {
  const failure = classifyApiError(error);
  if (status(error) === 404) return missing;
  if (failure.kind === 'forbidden') return 'Esta operación requiere permisos de administrador.';
  if (failure.kind === 'validation') return 'Revisa los datos del formulario.';
  if (failure.kind === 'conflict') {
    switch (failure.code) {
      case 'MEMBER_DUPLICATE': return 'Esta cuenta ya pertenece al tablero.';
      case 'CREATOR_PROTECTED': return 'La membresía de la persona que creó el tablero está protegida.';
      case 'ARCHIVED': return 'El tablero está archivado.';
      case 'ALREADY_IN_STATE': return 'El tablero ya se encuentra en ese estado.';
    }
  }
  if (failure.kind === 'network' || failure.kind === 'server' || failure.kind === 'unexpected') {
    return 'No se pudo confirmar el cambio. Revisa los datos actualizados antes de volver a enviarlo.';
  }
  return 'No se pudo guardar el cambio.';
}

function accessMayHaveChanged(error: unknown): boolean {
  return status(error) === 403 || status(error) === 404 || (error instanceof HttpErrorResponse && error.status === 409 && error.error?.code === 'ARCHIVED');
}

@Injectable({ providedIn: 'root' })
export class BoardsState {
  private readonly session = inject(Session);
  private readonly http = inject(BoardsHttp);
  private readonly inventoryRead = new BoardRead<readonly BoardSummary[]>();
  private readonly boardRead = new BoardRead<BoardContext>(this.session.profileRevision);
  private readonly membersRead = new BoardRead<readonly BoardMember[]>(this.session.profileRevision);
  private readonly historyRead = new BoardRead<readonly BoardActivityDto[]>();
  private readonly metricsRead = new BoardRead<BoardMetricsDto>();
  private readonly generation = signal<number | null>(null);
  private readonly location = signal<{ id: string } | null>(null);
  private readonly boardMutation = signal<object | null>(null);
  private readonly memberMutation = signal<object | null>(null);
  private readonly rosterOpen = signal(false);
  private readonly accessLost = signal(false);
  readonly inventory = computed(() => this.active() ? this.inventoryRead.value() : idle);
  readonly context = computed(() => {
    if (!this.active()) return idle;
    const result = this.boardRead.value();
    const user = this.session.user();
    if (!result.data || !user || !this.boardRead.isOlderThan(this.session.profileRevision())) return result;
    const people = result.data.people;
    if (!people.some((person) => person.userId === user.id && person.name !== user.name)) return result;
    return {
      ...result,
      data: { ...result.data, people: people.map((person) => person.userId === user.id
        ? { ...person, name: user.name } : person) },
    };
  });
  readonly members = computed(() => {
    if (!this.active() || this.context().data?.board.role !== 'ADMIN') return idle;
    const result = this.membersRead.value();
    const user = this.session.user();
    if (!result.data || !user || !this.membersRead.isOlderThan(this.session.profileRevision())) return result;
    return {
      ...result,
      data: result.data.map((member) => member.userId === user.id
        ? { ...member, name: user.name, email: user.email } : member),
    };
  });
  readonly history = computed(() => this.canReadReports() ? this.historyRead.value() : idle);
  readonly metrics = computed(() => this.canReadReports() ? this.metricsRead.value() : idle);
  readonly lost = computed(() => this.active() && this.accessLost());
  readonly boardSaving = computed(() => this.active() && this.boardMutation() !== null);
  readonly memberSaving = computed(() => this.active() && this.memberMutation() !== null);

  constructor() {
    effect(() => {
      const generation = this.session.currentGeneration();
      untracked(() => this.syncSession(generation));
    });
  }

  loadInventory(): Promise<void> {
    const generation = this.enterSession();
    if (generation === null) return Promise.resolve();
    return this.inventoryRead.load(this.http.inventory(), () => this.current(generation), () => readError);
  }

  openBoard(id: string): () => void {
    this.enterSession();
    const location = { id };
    this.clearBoard();
    this.location.set(location);
    if (/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) void this.loadContext();
    else this.accessLost.set(true);
    return () => {
      if (this.location() === location) this.clearBoard();
    };
  }

  loadContext(): Promise<void> {
    const generation = this.generation();
    const location = this.location();
    if (!location || !this.current(generation)) return Promise.resolve();
    return this.boardRead.load(this.http.kanban(location.id), () => this.inLocation(generation, location), (error) => {
      this.clearRoster();
      if (status(error) === 404 || status(error) === 403 || status(error) === 409) {
        this.accessLost.set(true);
        void this.refreshInventory();
        return noAccess;
      }
      return readError;
    }).then(() => {
      if (this.inLocation(generation, location) && this.context().data?.board.role !== 'ADMIN') {
        this.clearRoster();
        this.clearReports();
      }
    });
  }

  reconcileContents(boardId: string, generation: number): Promise<void> {
    if (!this.current(generation) || this.location()?.id !== boardId) return Promise.resolve();
    return this.refreshContext();
  }

  openRoster(boardId: string): Promise<void> {
    if (this.location()?.id !== boardId || this.context().data?.board.role !== 'ADMIN') return Promise.resolve();
    this.rosterOpen.set(true);
    return this.loadRoster();
  }

  closeRoster(boardId: string): void {
    if (this.location()?.id === boardId) this.clearRoster();
  }

  loadHistory(boardId: string): Promise<void> {
    return this.loadReport(boardId, this.historyRead, () => this.http.history(boardId));
  }

  loadMetrics(boardId: string): Promise<void> {
    return this.loadReport(boardId, this.metricsRead, () => this.http.metrics(boardId));
  }

  closeHistory(boardId: string): void {
    if (this.location()?.id === boardId) this.historyRead.reset();
  }

  closeMetrics(boardId: string): void {
    if (this.location()?.id === boardId) this.metricsRead.reset();
  }

  async saveBoard(action: 'create' | 'rename' | 'archive' | 'restore', name: string, board?: BoardSummary): Promise<Result> {
    const generation = this.enterSession();
    if (generation === null || this.boardSaving()) return ignored;
    if (action !== 'create' && (!board || !this.inventory().data?.some((item) =>
      item.id === board.id && item.role === 'ADMIN' && item.archived === (action === 'restore')))) return ignored;

    const mutation = {};
    this.boardMutation.set(mutation);
    try {
      const request = action === 'create' ? this.http.create(name) : action === 'rename'
        ? this.http.rename(board!.id, name) : this.http.archive(board!.id, action === 'archive');
      const result = await firstValueFrom(request);
      if (!this.current(generation)) return ignored;
      const inventory = this.inventory().data;
      this.inventoryRead.reset();
      if (inventory) {
        const exists = inventory.some((item) => item.id === result.id);
        this.inventoryRead.replace(exists
          ? inventory.map((item) => item.id === result.id ? result : item)
          : [...inventory, result]);
      }
      void this.loadInventory();
      return { saved: true, board: result };
    } catch (error) {
      if (!this.current(generation)) return ignored;
      void this.refreshInventory();
      return { saved: false, error: writeError(error, noAccess) };
    } finally {
      if (this.boardMutation() === mutation) this.boardMutation.set(null);
    }
  }

  add(boardId: string, email: string, role: BoardRole) {
    return this.saveMember(boardId, () => this.http.addMember(boardId, email, role),
      'No hay una cuenta registrada con ese correo.');
  }

  changeRole(boardId: string, member: BoardMember, role: BoardRole) {
    if (member.isCreator) return Promise.resolve(ignored);
    return this.saveMember(boardId, () => this.http.changeRole(boardId, member.userId, role),
      'La membresía ya no está disponible.', member.userId);
  }

  remove(boardId: string, member: BoardMember) {
    if (member.isCreator) return Promise.resolve(ignored);
    return this.saveMember(boardId, () => this.http.removeMember(boardId, member.userId),
      'La membresía ya no está disponible.', member.userId);
  }

  private loadRoster(): Promise<void> {
    const generation = this.generation();
    const location = this.location();
    if (!location || !this.rosterOpen() || this.context().data?.board.role !== 'ADMIN') return Promise.resolve();
    const accept = () => this.inLocation(generation, location) && this.rosterOpen()
      && this.context().data?.board.role === 'ADMIN';
    return this.membersRead.load(this.http.members(location.id), accept, (error) => {
      if (accessMayHaveChanged(error)) void this.recheckContext(error);
      return readError;
    });
  }

  private async saveMember(boardId: string, request: () => Observable<BoardMember | null>,
    missing: string, userId?: string): Promise<Result> {
    const generation = this.generation();
    const location = this.location();
    if (!location || location.id !== boardId || !this.current(generation) || this.memberSaving()
      || this.context().data?.board.role !== 'ADMIN') return ignored;

    const mutation = {};
    this.memberMutation.set(mutation);
    try {
      const result = await firstValueFrom(request());
      if (!this.inLocation(generation, location)) {
        this.reconcileOtherLocation(generation, boardId);
        return ignored;
      }
      const self = userId === this.session.user()?.id;
      if (self && !result) {
        this.boardRead.reset();
        this.clearRoster();
        this.accessLost.set(true);
        void this.refreshInventory();
      } else {
        if (self && result && result.role !== 'ADMIN') {
          const context = this.boardRead.value().data;
          this.clearRoster();
          this.clearReports();
          this.boardRead.reset(true);
          if (context) this.boardRead.replace({ ...context, board: { ...context.board, role: result.role } });
          void this.refreshInventory();
        } else {
          this.membersRead.reset();
        }
        await this.refreshContext();
        if (this.inLocation(generation, location)) void this.loadRoster();
      }
      return this.inLocation(generation, location) ? { saved: true } : ignored;
    } catch (error) {
      if (!this.inLocation(generation, location)) {
        this.reconcileOtherLocation(generation, boardId);
        return ignored;
      }
      if (accessMayHaveChanged(error)) {
        await this.recheckContext(error);
      } else if (status(error) === undefined || status(error) === 0 || (status(error) ?? 0) >= 500) {
        this.membersRead.reset();
        await this.refreshContext();
      }
      if (!this.inLocation(generation, location) || this.lost()) return ignored;
      void this.loadRoster();
      return { saved: false, error: writeError(error, missing) };
    } finally {
      if (this.memberMutation() === mutation) this.memberMutation.set(null);
    }
  }

  private reconcileOtherLocation(generation: number | null, boardId: string): void {
    if (!this.current(generation)) return;
    void this.refreshInventory();
    if (this.location()?.id === boardId) {
      this.clearRoster();
      this.boardRead.reset();
      void this.loadContext();
    }
  }

  private recheckContext(error: unknown): Promise<void> {
    if (status(error) === 403 || status(error) === 409) {
      this.clearRoster();
      this.boardRead.reset();
      return this.loadContext();
    }
    this.membersRead.reset();
    return this.refreshContext();
  }

  private refreshContext(): Promise<void> {
    this.boardRead.reset(true);
    return this.loadContext();
  }

  private refreshInventory(): Promise<void> {
    this.inventoryRead.reset();
    return this.loadInventory();
  }

  private clearRoster(): void {
    this.rosterOpen.set(false);
    this.membersRead.reset();
  }

  private canReadReports(): boolean {
    const board = this.context().data?.board;
    return !this.lost() && !!board && board.role === 'ADMIN' && !board.archived;
  }

  private loadReport<T>(boardId: string, read: BoardRead<T>, request: () => Observable<T>): Promise<void> {
    const location = this.location();
    const generation = this.generation();
    if (location?.id !== boardId || !this.canReadReports()) return Promise.resolve();

    return read.load(request(), () => this.inLocation(generation, location) && this.canReadReports(), (error) => {
      if (accessMayHaveChanged(error)) {
        void this.loadContext();
        return status(error) === 404 ? noAccess : writeError(error, noAccess);
      }
      return readError;
    });
  }

  private clearReports(): void {
    this.historyRead.reset();
    this.metricsRead.reset();
  }

  private clearBoard(): void {
    this.location.set(null);
    this.accessLost.set(false);
    this.memberMutation.set(null);
    this.boardRead.reset();
    this.clearRoster();
    this.clearReports();
  }

  private syncSession(generation: number | null): void {
    if (this.generation() === generation) return;
    this.generation.set(generation);
    this.inventoryRead.reset();
    this.boardMutation.set(null);
    this.clearBoard();
  }

  private enterSession(): number | null {
    const generation = this.session.credential()?.generation ?? null;
    this.syncSession(generation);
    return generation;
  }

  private active(): boolean {
    return this.current(this.generation());
  }

  private current(generation: number | null): boolean {
    return generation !== null && generation === this.session.currentGeneration();
  }

  private inLocation(generation: number | null, location: { id: string }): boolean {
    return this.current(generation) && this.location() === location;
  }
}
