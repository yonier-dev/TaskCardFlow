import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthMock } from '../../mocks/auth.mock';
import { BoardsMock } from '../../mocks/boards.mock';
import { CardsMock } from '../../mocks/cards.mock';
import { ListsMock } from '../../mocks/lists.mock';
import { LabelsMock } from '../../mocks/labels.mock';
import { BOARD_ROLE_LABELS } from '../../models/board';
import { formatCardDueDate } from '../../models/card';
import { BoardList, isValidWip, LIST_NAME_MAX_LENGTH, MAX_WIP_LIMIT } from '../../models/board-list';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { Navigation } from '../../shared/ui/navigation/navigation';
import { Profile } from '../profile/profile';
import { Members } from './members/members';
import { CardDialog } from './cards/card-dialog';

type ListAction = 'create' | 'edit' | 'archive' | 'archived';

const dialogTitles: Record<ListAction, string> = {
  create: 'Añadir lista',
  edit: 'Editar lista',
  archive: 'Archivar lista',
  archived: 'Listas archivadas',
};

@Component({
  standalone: true,
  imports: [CardDialog, Dialog, Members, Navigation, Profile, ReactiveFormsModule],
  templateUrl: './kanban.html',
  styleUrls: ['./kanban.css', './list-dialog.css', './observer.css', './cards/card-actions.css'],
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
