import { afterNextRender, Component, computed, ElementRef, inject, Injector, input, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { CardsMock } from '../../../mocks/cards.mock';
import { CARD_TITLE_MAX_LENGTH, Card } from '../../../models/card';
import { Dialog } from '../../../shared/ui/dialog/dialog';

type CardAction =
  | { readonly kind: 'create'; readonly listId: string }
  | { readonly kind: 'edit' | 'remove'; readonly listId: string; readonly card: Card };

const titles = { create: 'Añadir tarjeta', edit: 'Editar tarjeta', remove: 'Eliminar tarjeta' };

@Component({
  selector: 'app-card-dialog',
  standalone: true,
  imports: [Dialog, ReactiveFormsModule],
  templateUrl: './card-dialog.html',
  styleUrl: './card-dialog.css',
})
export class CardDialog {
  private readonly store = inject(CardsMock);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly modal = viewChild.required<Dialog>('modal');
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  readonly boardId = input.required<string>();
  readonly completed = output<string>();
  readonly action = signal<CardAction | null>(null);
  readonly title = computed(() => titles[this.action()?.kind ?? 'create']);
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
    this.error.set('');
    this.form.reset({ title: card?.title ?? '', description: card?.description ?? '' });
    afterNextRender(() => {
      this.modal().open(trigger);
      this.titleInput()?.nativeElement.focus();
    }, { injector: this.injector });
  }

  submit(): void {
    const action = this.action();
    if (!action) return;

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
      this.error.set('No se pudo guardar la tarjeta en esta lista.');
      return;
    }

    this.completed.emit(action.kind === 'create' ? 'Tarjeta creada.' : 'Tarjeta actualizada.');
    this.modal().close();
  }
}
