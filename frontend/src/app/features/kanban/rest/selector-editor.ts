import { Component, computed, inject, signal } from '@angular/core';
import { CARD_PRIORITIES, type CardPriority } from '../../../models/card';
import { KanbanState } from './kanban-state';
import { reapplySelectors, selectorsFromCard, type SelectorsDto } from './selectors.dto';

type Draft = {
  cardId: string;
  revision: string;
  original: SelectorsDto;
  value: SelectorsDto;
};

@Component({
  selector: 'app-rest-selector-editor',
  styleUrl: './selector-editor.css',
  templateUrl: './selector-editor.html',
})
export class SelectorEditor {
  readonly state = inject(KanbanState);
  readonly priorities = CARD_PRIORITIES;
  readonly draft = signal<Draft | null>(null);
  readonly review = signal(false);
  readonly message = signal('');
  readonly values = computed(() => {
    const draft = this.draft();
    const card = this.state.detail().data?.card;
    return draft?.value ?? (card && selectorsFromCard(card));
  });

  start(): void {
    const card = this.state.detail().data?.card;
    if (!card || !this.state.admin()) return;
    const original = selectorsFromCard(card);
    this.draft.set({ cardId: card.id, revision: card.selectorsVersion, original, value: original });
    this.message.set('');
  }

  cancel(): void {
    this.draft.set(null);
    this.review.set(false);
    this.message.set('');
  }

  patch(changes: Partial<SelectorsDto>): void {
    if (!this.draft()) this.start();
    this.draft.update((draft) => draft && { ...draft, value: { ...draft.value, ...changes } });
  }

  toggle(field: 'assigneeIds' | 'labelIds', id: string, checked: boolean): void {
    const ids = this.values()?.[field] ?? [];
    this.patch({ [field]: checked ? [...new Set([...ids, id])] : ids.filter((value) => value !== id) });
  }

  clear(): void {
    this.patch({ assigneeIds: [], labelIds: [], priority: null, dueDate: null });
  }

  priority(value: string): void {
    this.patch({ priority: value ? value as CardPriority : null });
  }

  requireReview(message: string): void {
    this.review.set(true);
    this.message.set(message);
  }

  reload(): void {
    const edit = this.draft();
    if (edit) void this.state.openDetail(edit.cardId);
  }

  prepareReapply(): void {
    const edit = this.draft();
    const card = this.state.detail().data?.card;
    const context = this.state.context();
    if (!edit || card?.id !== edit.cardId || !context || this.state.detail().loading) return;
    const original = selectorsFromCard(card);
    const value = reapplySelectors(edit.original, edit.value, original);
    this.draft.set({ ...edit, revision: card.selectorsVersion, original, value: {
      ...value,
      assigneeIds: value.assigneeIds.filter((id) => context.people.some((person) => person.id === id)),
      labelIds: value.labelIds.filter((id) => context.labels.some((label) => label.id === id)),
    } });
    this.review.set(false);
    this.message.set('Borrador actualizado. Revisa la selección y pulsa Guardar cambios para confirmar.');
  }

  async save(): Promise<void> {
    const edit = this.draft();
    if (!edit || this.review() || this.state.saving()) return;
    const result = await this.state.replaceSelectors(edit.cardId, edit.revision, edit.value);
    if (this.draft() !== edit) return;
    if (result.saved) this.cancel();
    this.review.set(result.review ?? false);
    this.message.set(result.saved ? 'Selectores actualizados.' : result.error ?? '');
  }
}
