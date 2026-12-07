import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, linkedSignal, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthMock } from '../../mocks/auth.mock';
import { BoardsMock } from '../../mocks/boards.mock';
import { CardsMock } from '../../mocks/cards.mock';
import { ListsMock } from '../../mocks/lists.mock';
import { LabelsMock } from '../../mocks/labels.mock';
import { BOARD_ROLE_LABELS } from '../../models/board';
import { CARD_PRIORITIES, Card, formatCardDueDate } from '../../models/card';
import { BoardList, isValidWip, LIST_NAME_MAX_LENGTH, MAX_WIP_LIMIT } from '../../models/board-list';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { Navigation } from '../../shared/ui/navigation/navigation';
import { Profile } from '../profile/profile';
import { Members } from './members/members';
import { CardDialog } from './cards/card-dialog';
import { BoardHistory } from './board-history';
import { BoardMetrics } from './board-metrics';
import { CardCriteria, emptyCriteria, filterCards, FilterCategory, hasCriteria } from './card-search';

interface DropTarget {
  readonly listId: string;
  readonly beforeId: string | null;
}

type ListAction = 'create' | 'edit' | 'archive' | 'archived';

const dialogTitles: Record<ListAction, string> = {
  create: 'Añadir lista',
  edit: 'Editar lista',
  archive: 'Archivar lista',
  archived: 'Listas archivadas',
};

@Component({
  standalone: true,
  host: { '(document:keydown.escape)': 'endDrag()' },
  imports: [BoardHistory, BoardMetrics, CardDialog, Dialog, Members, Navigation, Profile, ReactiveFormsModule],
  templateUrl: './kanban.html',
  styleUrls: ['./kanban.css', './list-dialog.css', './observer.css', './movement.css', './search.css', './cards/card-actions.css'],
})
export class Kanban {
  private readonly auth = inject(AuthMock);
  private readonly boards = inject(BoardsMock);
  private readonly store = inject(ListsMock);
  private readonly labels = inject(LabelsMock);
  private readonly cardStore = inject(CardsMock);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly panel = viewChild.required<Dialog>('listDialog');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('listName');
  private readonly wipInput = viewChild<ElementRef<HTMLInputElement>>('wipLimit');
  private readonly archiveTitle = viewChild<ElementRef<HTMLElement>>('archiveTitle');

  readonly user = this.auth.user;
  readonly board = computed(() => this.boards.activeBoard(this.params().get('boardId') ?? ''));
  readonly canManage = computed(() => this.board()?.role === 'ADMIN');
  readonly canEditCards = computed(() => {
    const role = this.board()?.role;
    return role === 'ADMIN' || role === 'MIEMBRO';
  });
  readonly cards = computed(() => this.cardStore.cardsFor(this.board()?.id ?? ''));
  private readonly people = computed(() => this.boards.peopleForCards(this.board()?.id ?? ''));
  readonly formatDue = formatCardDueDate;
  private readonly boardLabels = computed(() => this.labels.labelsFor(this.board()?.id ?? ''));

  private readonly filterOptions = computed(() => ({
    boardId: this.board()?.id,
    assignees: new Set(this.people().map(({ id }) => id)),
    labels: new Set(this.boardLabels().map(({ id }) => id)),
  }));
  readonly criteria = linkedSignal<ReturnType<typeof this.filterOptions>, CardCriteria>({
    source: this.filterOptions,
    computation: (options, previous) => {
      if (!previous || previous.source.boardId !== options.boardId) return emptyCriteria();

      const criteria = previous.value;
      return {
        ...criteria,
        assignees: criteria.assignees.filter((id) => options.assignees.has(id)),
        labels: criteria.labels.filter((id) => options.labels.has(id)),
      };
    },
  });
  readonly filtering = computed(() => hasCriteria(this.criteria()));
  readonly shown = computed(() => {
    const all = this.cards();
    if (!this.filtering()) return all;
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((p) => String(p).padStart(2, '0')).join('-');
    return new Map([...all].map(([id, cards]) => [id, filterCards(cards, this.criteria(), today)]));
  });
  readonly matchCount = computed(() => [...this.shown().values()].reduce((sum, cards) => sum + cards.length, 0));
  readonly matchMessage = computed(() => {
    const count = this.matchCount();
    return count === 1 ? '1 tarjeta coincide.' : count ? count + ' tarjetas coinciden.' : 'Sin coincidencias.';
  });
  readonly filterGroups = computed(() => [
    { key: 'assignees', name: 'Responsable', options: this.people().map(({ id, name }) => ({ id, name })) },
    { key: 'labels', name: 'Etiqueta', options: this.boardLabels().map(({ id, name }) => ({ id, name })) },
    { key: 'due', name: 'Vencimiento', options: [
      { id: 'overdue', name: 'Vencidas' }, { id: 'today', name: 'Hoy' },
      { id: 'upcoming', name: 'Próximas' }, { id: 'none', name: 'Sin vencimiento' },
    ] },
    { key: 'priorities', name: 'Prioridad', options: CARD_PRIORITIES.map((name) => ({ id: name, name })) },
  ] satisfies { key: FilterCategory; name: string; options: { id: string; name: string }[] }[]);

  setQuery(query: string): void {
    this.criteria.update((value) => ({ ...value, query }));
  }

  toggleFilter(key: FilterCategory, id: string): void {
    this.criteria.update((value) => ({
      ...value, [key]: value[key].includes(id) ? value[key].filter((entry) => entry !== id) : [...value[key], id],
    }));
  }

  clearFilter(key: FilterCategory): void {
    this.criteria.update((value) => ({ ...value, [key]: [] }));
  }

  clearCriteria(): void {
    this.criteria.set(emptyCriteria());
  }

  private readonly moveDialog = viewChild.required<Dialog>('moveDialog');
  readonly moving = signal<Card | null>(null);
  readonly dragging = signal<Card | null>(null);
  private pointer: { id: number; x: number; y: number; card: Card } | null = null;
  private suppressClick = false;
  readonly dropTarget = signal<DropTarget | null>(null);
  readonly moveList = signal('');
  readonly moveBefore = signal('');
  readonly moveError = signal('');
  readonly destinationCards = computed(() =>
    (this.cards().get(this.moveList()) ?? []).filter(({ id }) => id !== this.moving()?.id),
  );

  openMove(event: MouseEvent, card: Card, trigger: HTMLElement): void {
    if (this.filtering()) return;
    if (event.detail && this.suppressClick) {
      this.suppressClick = false;
      return;
    }
    this.moving.set(card);
    this.moveList.set(card.listId);
    const cards = this.cards().get(card.listId) ?? [];
    this.moveBefore.set(cards[cards.findIndex(({ id }) => id === card.id) + 1]?.id ?? '');
    this.moveError.set('');
    afterNextRender(() => this.moveDialog().open(trigger), { injector: this.injector });
  }

  selectMoveList(listId: string): void {
    this.moveList.set(listId);
    this.moveBefore.set('');
    this.moveError.set('');
  }

  submitMove(): void {
    const card = this.moving();
    if (!card) return;

    const error = this.moveCard(card, { listId: this.moveList(), beforeId: this.moveBefore() || null });
    this.moveError.set(error);
    if (!error) {
      this.moveDialog().close();
      afterNextRender(() => {
        this.host.nativeElement.ownerDocument.getElementById('move-' + card.id)?.focus();
      }, { injector: this.injector });
    }
  }

  startDrag(event: PointerEvent, card: Card, handle: HTMLElement): void {
    this.suppressClick = false;
    if (event.pointerType === 'touch' || event.button !== 0 || !this.canManage() || this.filtering()) return;

    this.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, card };
    handle.setPointerCapture(event.pointerId);
  }

  updateDrag(event: PointerEvent): void {
    const pointer = this.pointer;
    if (!pointer || event.pointerId !== pointer.id) return;
    if (!this.dragging()) {
      if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 6) return;
      this.dragging.set(pointer.card);
      this.suppressClick = true;
      this.notice.set('');
    }

    const columns = this.host.nativeElement.querySelector<HTMLElement>('.columns');
    if (columns && columns.scrollWidth > columns.clientWidth) {
      const bounds = columns.getBoundingClientRect();
      if (event.clientX > bounds.right - 26) columns.scrollLeft += 18;
      if (event.clientX < bounds.left + 26) columns.scrollLeft -= 18;
    }

    const target = this.targetAt(event);
    const current = this.dropTarget();
    if (current?.listId !== target?.listId || current?.beforeId !== target?.beforeId) this.dropTarget.set(target);
  }

  endDrag(): void {
    this.pointer = null;
    this.dragging.set(null);
    this.dropTarget.set(null);
  }

  drop(event: PointerEvent): void {
    if (this.pointer?.id !== event.pointerId) return;

    const card = this.dragging();
    const target = card ? this.targetAt(event) : null;
    if (card && target) {
      const error = this.moveCard(card, target);
      if (error) this.notice.set(error);
    }
    this.endDrag();
  }

  allowDropIn(list: BoardList, count: number): boolean {
    return list.wipLimit === null || count < list.wipLimit;
  }

  private targetAt(event: PointerEvent): DropTarget | null {
    const hit = this.host.nativeElement.ownerDocument.elementFromPoint(event.clientX, event.clientY);
    const listId = hit?.closest<HTMLElement>('[data-list-id]')?.dataset['listId'];
    if (!listId) return null;

    const element = hit?.closest<HTMLElement>('[data-card-id]');
    if (!element) return { listId, beforeId: null };

    const rect = element.getBoundingClientRect();
    const id = element.dataset['cardId'] ?? null;
    const cards = this.cards().get(listId) ?? [];
    const after = cards[cards.findIndex((card) => card.id === id) + 1]?.id ?? null;
    return { listId, beforeId: event.clientY < rect.top + rect.height / 2 ? id : after };
  }

  private moveCard(card: Card, target: DropTarget): string {
    if (this.filtering()) return 'Limpia la búsqueda y los filtros para mover tarjetas.';
    const result = this.cardStore.move(this.board()?.id ?? '', card.listId, card.id, target.listId, target.beforeId);
    if (result === 'full') {
      const name = this.active().find(({ id }) => id === target.listId)?.name;
      return 'Límite alcanzado. La lista «' + name + '» ya no admite más tarjetas.';
    }
    if (result !== 'success') return 'No se pudo mover la tarjeta a esa posición.';

    this.notice.set('Tarjeta movida.');
    return '';
  }

  labelsFor(ids: readonly string[]) {
    return this.boardLabels().filter(({ id }) => ids.includes(id));
  }

  assigneeNames(ids: readonly string[]): string {
    return this.people().filter(({ id }) => ids.includes(id)).map(({ name }) => name).join(', ');
  }
  readonly observing = computed(() => this.board()?.role === 'OBSERVADOR');
  readonly roleLabel = computed(() => {
    const board = this.board();
    return board ? BOARD_ROLE_LABELS[board.role] : '';
  });
  readonly initials = computed(() =>
    (this.user()?.name ?? '').split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase(),
  );

  private readonly lists = computed(() => {
    const board = this.board();
    return board ? this.store.listsFor(board.id) : [];
  });
  readonly active = computed(() => this.lists().filter((list) => !list.archived));
  readonly archived = computed(() => this.lists().filter((list) => list.archived));
  readonly selection = signal<string | null>(null);
  readonly selected = computed(() =>
    this.active().find((list) => list.id === this.selection()) ?? this.active()[0],
  );

  readonly action = signal<ListAction>('create');
  readonly dialogTitle = computed(() => dialogTitles[this.action()]);
  readonly target = signal<BoardList | undefined>(undefined);
  readonly notice = signal('');
  readonly dialogError = signal('');
  readonly archiveNotice = signal('');
  readonly maxName = LIST_NAME_MAX_LENGTH;
  readonly maxWip = MAX_WIP_LIMIT;
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(LIST_NAME_MAX_LENGTH)],
    }),
    wipLimit: new FormControl<number | null>(null, {
      validators: [(control) => isValidWip(control.value) ? null : { invalidWip: true }],
    }),
  });

  constructor() {
    effect(() => {
      const board = this.board();
      if (board) {
        this.store.initialize(board.id);
        this.cardStore.initialize(board.id);
      } else {
        const destination = this.user() ? '/boards' : '/login';
        void this.router.navigateByUrl(destination, { replaceUrl: true });
      }
    });
  }

  open(action: ListAction, trigger: HTMLElement, list = this.selected()): void {
    if (this.observing()) return;
    if ((action !== 'archived' && !this.canManage())
        || ((action === 'edit' || action === 'archive') && !list)) return;

    this.action.set(action);
    this.target.set(action === 'edit' || action === 'archive' ? list : undefined);
    this.dialogError.set('');
    this.archiveNotice.set('');
    this.form.reset(action === 'edit' ? { name: list?.name ?? '', wipLimit: list?.wipLimit ?? null } : undefined);
    afterNextRender(() => {
      this.panel().open(trigger);
      this.nameInput()?.nativeElement.focus();
    }, { injector: this.injector });
  }

  save(): void {
    const board = this.board();
    const action = this.action();
    const target = this.target();
    if (!board || action === 'archived') return;

    if (action === 'archive') {
      if (!target || !this.store.setArchived(board.id, target.id, true)) return this.showError();
      this.notice.set('Lista archivada.');
    } else {
      const input = this.form.getRawValue();
      this.form.controls.name.setValue(input.name.trim());
      if (this.wipInput()?.nativeElement.validity.badInput) {
        this.form.controls.wipLimit.setErrors({ invalidWip: true });
      }
      this.form.markAllAsTouched();
      if (this.form.invalid) {
        const field = this.form.controls.name.invalid ? this.nameInput() : this.wipInput();
        field?.nativeElement.focus();
        return;
      }

      const details = this.form.getRawValue();
      if (action === 'create') {
        const created = this.store.create(board.id, details);
        if (!created) return this.showError();
        this.selection.set(created.id);
        this.notice.set('Lista creada.');
      } else {
        if (!target || !this.store.edit(board.id, target.id, details)) return this.showError();
        this.notice.set('Lista actualizada.');
      }
    }

    this.panel().close();
    if (action === 'archive') {
      afterNextRender(() => {
        const next = this.selected();
        const fallback = next ? 'list-' + next.id : 'kanban-title';
        this.host.nativeElement.ownerDocument.getElementById(fallback)?.focus();
      }, { injector: this.injector });
    }
  }

  restore(list: BoardList): void {
    const id = this.board()?.id;
    if (!id || !this.store.setArchived(id, list.id, false)) return this.showError();

    this.archiveNotice.set('Lista restaurada.');
    this.notice.set('Lista restaurada.');
    this.dialogError.set('');
    this.archiveTitle()?.nativeElement.focus();
  }

  signOut(): void {
    this.auth.signOut();
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private showError(): void {
    this.dialogError.set('No se pudo completar la operación en este tablero.');
  }

}
