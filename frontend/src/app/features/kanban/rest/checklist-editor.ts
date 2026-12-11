import type { Checklist } from '../../../models/card-collaboration';
import {
  createLocalChecklist,
  addLocalItem,
  updateLocalItem,
  removeLocalItem,
} from './checklist-draft';
import { Component, computed, inject, signal } from '@angular/core';
import { KanbanState } from './kanban-state';

@Component({
  selector: 'app-rest-checklist-editor',
  standalone: true,
  templateUrl: './checklist-editor.html',
  styleUrl: './checklist-editor.css',
})
export class ChecklistEditor {
  readonly state = inject(KanbanState);

  readonly detail = computed(() => this.state.detail().data);
  readonly draft = signal<Checklist | null | undefined>(undefined);

  readonly checklist = computed(() => {
    const draft = this.draft();
    return draft === undefined
      ? this.detail()?.checklist ?? null
      : draft;
  });

  resetDraft(): void {
    this.draft.set(undefined);
    this.name.set('');
    this.description.set('');
    this.cancelRename();
    this.cancelEditItem();
    this.confirmation.set(null);
    this.error.set('');
    this.notice.set('');
  }

  readonly name = signal('');
  readonly description = signal('');
  readonly editingName = signal(false);
  readonly editingItem = signal<string | null>(null);
  readonly itemDraft = signal('');
  readonly confirmation = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');

  readonly total = computed(() => this.checklist()?.items.length ?? 0);

  readonly completed = computed(() =>
    this.checklist()?.items.filter(item => item.completed).length ?? 0
  );

  readonly progress = computed(() =>
    this.total() ? Math.round(this.completed() / this.total() * 100) : 0
  );

  create(): void {
    const cardId = this.detail()?.card.id;
    const name = this.name().trim();

    if (!cardId || !this.state.admin()
      || this.state.saving() || this.checklist()
      || !name || Array.from(name).length > 120) return;

    this.draft.set(createLocalChecklist(cardId, name));
    this.name.set('');
  }

  startRename(): void {
    const checklist = this.checklist();
    if (!checklist || !this.state.admin()) return;

    this.name.set(checklist.name);
    this.editingName.set(true);
  }

  cancelRename(): void {
    this.editingName.set(false);
    this.name.set('');
  }

  rename(): void {
    const checklist = this.checklist();
    const name = this.name().trim();

    if (!checklist || !this.state.admin()
      || this.state.saving()
      || !name || Array.from(name).length > 120) return;

    this.draft.set({ ...checklist, name });
    this.cancelRename();
  }

  remove(): void {
    const checklist = this.checklist();

    if (!checklist || !this.state.admin()
      || this.state.saving()
      || this.confirmation() !== checklist.id) return;

    this.draft.set(null);
    this.confirmation.set(null);
    this.cancelRename();
    this.cancelEditItem();
    this.description.set('');
  }

  addItem(): void {
    const checklist = this.checklist();
    const description = this.description().trim();

    if (!checklist || !this.state.admin()
      || this.state.saving() || !description) return;

    this.draft.set(addLocalItem(checklist, description));
    this.description.set('');
  }

  startEditItem(id: string, description: string): void {
    if (!this.state.admin()) return;

    this.editingItem.set(id);
    this.itemDraft.set(description);
  }

  cancelEditItem(): void {
    this.editingItem.set(null);
    this.itemDraft.set('');
  }

  saveItem(id: string): void {
    const checklist = this.checklist();
    const description = this.itemDraft().trim();

    if (!checklist || !this.state.admin()
      || this.state.saving() || !description
      || this.editingItem() !== id) return;

    this.draft.set(
      updateLocalItem(checklist, id, { description }),
    );

    this.cancelEditItem();
  }

  toggleItem(id: string, completed: boolean): void {
    const checklist = this.checklist();

    if (!checklist || !this.state.canEditCards()
      || this.state.saving()) return;

    this.draft.set(
      updateLocalItem(checklist, id, { completed }),
    );
  }

  removeItem(id: string): void {
    const checklist = this.checklist();

    if (!checklist || !this.state.admin()
      || this.state.saving()
      || this.confirmation() !== id) return;

    this.draft.set(removeLocalItem(checklist, id));
    this.confirmation.set(null);

    if (this.editingItem() === id) this.cancelEditItem();
  }
}
