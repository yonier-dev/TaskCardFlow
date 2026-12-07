import { Component, computed, inject, input, model, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { LabelsMock } from '../../../../mocks/labels.mock';
import { BoardLabel, LABEL_NAME_LIMIT } from '../../../../models/card-collaboration';

@Component({
  selector: 'app-card-labels',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './labels.html',
  styleUrl: './labels.css',
})
export class CardLabels {
  private readonly store = inject(LabelsMock);
  readonly boardId = input.required<string>();
  readonly selected = model<readonly string[]>([]);
  readonly labels = computed(() => this.store.labelsFor(this.boardId()));
  readonly managing = signal(false);
  readonly editing = signal<BoardLabel | null>(null);
  readonly deleting = signal<BoardLabel | null>(null);
  readonly notice = signal('');
  readonly error = signal('');
  readonly limit = LABEL_NAME_LIMIT;
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(LABEL_NAME_LIMIT)],
    }),
    color: new FormControl('#8ca9f8', { nonNullable: true }),
  });

  associate(select: HTMLSelectElement): void {
    const id = select.value;
    select.value = '';
    if (!id || this.selected().includes(id) || !this.labels().some((label) => label.id === id)) return;

    this.selected.update((ids) => [...ids, id]);
  }

  dissociate(id: string): void {
    this.selected.update((ids) => ids.filter((entry) => entry !== id));
  }

  openCatalog(): void {
    this.managing.set(true);
    this.resetDraft();
  }

  resetDraft(): void {
    this.editing.set(null);
    this.deleting.set(null);
    this.form.reset();
    this.error.set('');
    this.notice.set('');
  }

  edit(label: BoardLabel): void {
    this.resetDraft();
    this.editing.set(label);
    this.form.setValue({ name: label.name, color: label.color.toLowerCase() });
  }

  save(): void {
    this.form.controls.name.setValue(this.form.controls.name.value.trim());
    this.form.markAllAsTouched();
    this.error.set('');
    this.notice.set('');
    if (this.form.invalid) return;

    const editing = this.editing();
    const details = this.form.getRawValue();
    const saved = editing
      ? this.store.edit(this.boardId(), editing.id, details)
      : !!this.store.create(this.boardId(), details);
    if (!saved) {
      this.error.set('No se pudo guardar la etiqueta.');
      return;
    }

    this.resetDraft();
    this.notice.set(editing ? 'Etiqueta actualizada.' : 'Etiqueta creada.');
  }

  confirmDeletion(): void {
    const label = this.deleting();
    if (!label) return;
    if (!this.store.remove(this.boardId(), label.id)) {
      this.error.set('No se pudo eliminar la etiqueta.');
      return;
    }
    this.dissociate(label.id);
    this.resetDraft();
    this.notice.set('Etiqueta eliminada del tablero.');
  }
}
