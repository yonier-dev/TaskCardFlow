import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BoardsMock } from '../../../mocks/boards.mock';
import { CardsMock, CardSelectorResult } from '../../../mocks/cards.mock';
import { CARD_PRIORITIES, CARD_TITLE_MAX_LENGTH, Card, CardPriority, formatCardDueDate } from '../../../models/card';
import { Dialog } from '../../../shared/ui/dialog/dialog';
import { CardActivity } from './activity/activity';
import { CardLabels } from './labels/labels';
import { LabelsMock } from '../../../mocks/labels.mock';

type CardAction =
  | { readonly kind: 'create'; readonly listId: string }
  | { readonly kind: 'edit' | 'remove' | 'view'; readonly listId: string; readonly card: Card };

const titles = {
  create: 'Añadir tarjeta', edit: 'Editar tarjeta', remove: 'Eliminar tarjeta', view: 'Detalles de tarjeta',
};

const selectorErrors: Record<Exclude<CardSelectorResult, 'success'>, string> = {
  forbidden: 'Solo un administrador puede modificar los selectores.',
  duplicate: 'Un responsable solo puede asignarse una vez.',
  unknownMember: 'Uno de los responsables ya no pertenece al tablero.',
  invalidDate: 'Introduce una fecha válida.',
  invalidPriority: 'Selecciona una prioridad válida.',
  unavailable: 'La tarjeta ya no está disponible en esta lista.',
  duplicateLabel: 'Una etiqueta solo puede asociarse una vez.',
  unknownLabel: 'Una etiqueta ya no está disponible en este tablero.',
};

@Component({
  selector: 'app-card-dialog',
  standalone: true,
  imports: [CardActivity, CardLabels, Dialog, ReactiveFormsModule],
  templateUrl: './card-dialog.html',
  styleUrl: './card-dialog.css',
})
export class CardDialog {
  private readonly store = inject(CardsMock);
  private readonly boards = inject(BoardsMock);
  private readonly labels = inject(LabelsMock);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly modal = viewChild.required<Dialog>('modal');
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');
  private readonly selectorsTrigger = viewChild<ElementRef<HTMLButtonElement>>('selectorsTrigger');
  private readonly assigneeInput = viewChild<ElementRef<HTMLSelectElement>>('assigneeInput');

  readonly boardId = input.required<string>();
  readonly completed = output<string>();
  readonly action = signal<CardAction | null>(null);
  readonly selectorsOpen = signal(false);
  readonly note = signal('');
  readonly assigneeIds = signal<readonly string[]>([]);
  readonly labelIds = signal<readonly string[]>([]);
  readonly priority = signal<CardPriority | null>(null);
  readonly dueDate = new FormControl('', { nonNullable: true });
  readonly priorities = CARD_PRIORITIES;
  readonly formatDue = formatCardDueDate;
  readonly title = computed(() => this.selectorsOpen() ? 'Selectores de tarjeta' : titles[this.action()?.kind ?? 'create']);
  readonly people = computed(() => this.boards.peopleForCards(this.boardId()));
  readonly card = computed(() => {
    const action = this.action();
    if (!action || action.kind === 'create') return undefined;
    return this.store.cardsFor(this.boardId()).get(action.listId)?.find(({ id }) => id === action.card.id);
  });
  readonly cardLabels = computed(() => {
    const card = this.card();
    return this.labels.labelsFor(this.boardId()).filter((label) => card?.labelIds.includes(label.id));
  });
  readonly activityContext = computed(() => {
    const action = this.action();
    const card = this.card();
    return card && (action?.kind === 'edit' || action?.kind === 'view')
      ? { boardId: this.boardId(), listId: card.listId, cardId: card.id } : null;
  });
  readonly canConfigure = computed(() =>
    this.action()?.kind === 'edit' && this.boards.activeBoard(this.boardId())?.role === 'ADMIN',
  );
  readonly error = signal('');
  readonly maxTitle = CARD_TITLE_MAX_LENGTH;
  readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(CARD_TITLE_MAX_LENGTH)],
    }),
    description: new FormControl('', { nonNullable: true }),
  });

  open(action: CardAction, trigger: HTMLElement): void {
    const card = action.kind === 'create' ? null : action.card;
    this.action.set(action);
    this.selectorsOpen.set(false);
    this.note.set('');
    this.error.set('');
    this.form.reset({ title: card?.title ?? '', description: card?.description ?? '' });
    afterNextRender(() => {
      this.modal().open(trigger);
      if (action.kind !== 'view') this.titleInput()?.nativeElement.focus();
    }, { injector: this.injector });
  }

  openSelectors(): void {
    const card = this.card();
    if (!this.canConfigure() || !card) return;

    this.assigneeIds.set(card.assigneeIds);
    this.labelIds.set(card.labelIds);
    this.priority.set(card.priority);
    this.dueDate.reset(card.dueAt?.slice(0, 10) ?? '');
    this.error.set('');
    this.note.set('');
    this.selectorsOpen.set(true);
    afterNextRender(() => this.assigneeInput()?.nativeElement.focus(), { injector: this.injector });
  }

  addAssignee(select: HTMLSelectElement): void {
    const id = select.value;
    select.value = '';
    if (!id || this.assigneeIds().includes(id)) return;

    this.assigneeIds.update((ids) => [...ids, id]);
  }

  removeAssignee(id: string): void {
    this.assigneeIds.update((ids) => ids.filter((entry) => entry !== id));
    this.assigneeInput()?.nativeElement.focus();
  }

  assigneeNames(ids: readonly string[]): string {
    return this.people().filter(({ id }) => ids.includes(id)).map(({ name }) => name).join(', ');
  }

  returnToCard(): void {
    this.error.set('');
    this.selectorsOpen.set(false);
    afterNextRender(() => this.selectorsTrigger()?.nativeElement.focus(), { injector: this.injector });
  }

  applySelectors(input: HTMLInputElement): void {
    const card = this.card();
    if (!card || !this.canConfigure()) return;

    const result = input.validity.badInput ? 'invalidDate' : this.store.updateSelectors(
      this.boardId(), card.listId, card.id, {
        assigneeIds: this.assigneeIds(),
        labelIds: this.labelIds(),
        dueDate: this.dueDate.value,
        priority: this.priority(),
      },
    );
    if (result !== 'success') {
      this.error.set(selectorErrors[result]);
      return;
    }

    this.completed.emit('Selectores actualizados.');
    this.note.set('Selectores actualizados.');
    this.returnToCard();
  }

  submit(): void {
    const action = this.action();
    if (!action || action.kind === 'view' || this.selectorsOpen()) return;

    this.error.set('');
    const boardId = this.boardId();
    if (action.kind === 'remove') {
      if (!this.store.remove(boardId, action.listId, action.card.id)) {
        this.error.set('No se pudo eliminar la tarjeta de esta lista.');
        return;
      }
      this.completed.emit('Tarjeta eliminada.');
      this.modal().close();
      afterNextRender(() => {
        this.host.nativeElement.ownerDocument.getElementById('list-' + action.listId)?.focus();
      }, { injector: this.injector });
      return;
    }

    this.form.controls.title.setValue(this.form.controls.title.value.trim());
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.titleInput()?.nativeElement.focus();
      return;
    }

    const details = this.form.getRawValue();
    const saved = action.kind === 'create'
      ? this.store.create(boardId, action.listId, details)
      : this.store.edit(boardId, action.listId, action.card.id, details);
    if (!saved) {
      this.error.set(action.kind === 'create' && this.store.isFull(boardId, action.listId)
        ? 'Límite alcanzado. La lista ya no admite más tarjetas.'
        : 'No se pudo guardar la tarjeta en esta lista.');
      return;
    }

    this.completed.emit(action.kind === 'create' ? 'Tarjeta creada.' : 'Tarjeta actualizada.');
    this.modal().close();
  }
}
