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
  readonly checklist = computed(() => this.detail()?.checklist ?? null);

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

  private async execute(
    action: () => Promise<{ saved: boolean; error?: string }>,
    message: string,
    reset?: () => void,
  ): Promise<void> {
    if (this.state.saving()) return;

    this.error.set('');
    this.notice.set('');

    const result = await action();

    if (result.saved) {
      reset?.();
      this.notice.set(message);
    } else {
      this.error.set(
        result.error ?? 'No se pudo completar la operación.'
      );
    }
  }

  create(): void {
    const cardId = this.detail()?.card.id;
    if (!cardId || !this.state.admin()) return;

    void this.execute(
      () => this.state.createChecklist(cardId, this.name()),
      'Checklist creado.',
      () => this.name.set(''),
    );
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
    const detail = this.detail();
    const checklist = this.checklist();

    if (!detail || !checklist || !this.state.admin()) return;

    void this.execute(
      () => this.state.renameChecklist(
        detail.card.id, checklist.id, this.name()
      ),
      'Checklist actualizado.',
      () => this.cancelRename(),
    );
  }

  remove(): void {
    const detail = this.detail();
    const checklist = this.checklist();

    if (!detail || !checklist || !this.state.admin()
      || this.confirmation() !== checklist.id) return;

    void this.execute(
      () => this.state.removeChecklist(detail.card.id, checklist.id),
      'Checklist eliminado.',
      () => {
        this.confirmation.set(null);
        this.cancelRename();
        this.cancelEditItem();
        this.description.set('');
      },
    );
  }

  addItem(): void {
    const detail = this.detail();
    const checklist = this.checklist();

    if (!detail || !checklist || !this.state.admin()) return;

    void this.execute(
      () => this.state.createItem(
        detail.card.id, checklist.id, this.description()
      ),
      'Ítem añadido.',
      () => this.description.set(''),
    );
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
    const cardId = this.detail()?.card.id;

    if (!cardId || !this.state.admin()
      || this.editingItem() !== id) return;

    void this.execute(
      () => this.state.editItem(cardId, id, this.itemDraft()),
      'Ítem actualizado.',
      () => this.cancelEditItem(),
    );
  }

  toggleItem(id: string, completed: boolean): void {
    const cardId = this.detail()?.card.id;
    if (!cardId || !this.state.canEditCards()) return;

    void this.execute(
      () => this.state.setItemCompleted(cardId, id, completed),
      'Estado actualizado.',
    );
  }

  removeItem(id: string): void {
    const cardId = this.detail()?.card.id;

    if (!cardId || !this.state.admin()
      || this.confirmation() !== id) return;

    void this.execute(
      () => this.state.removeItem(cardId, id),
      'Ítem eliminado.',
      () => {
        this.confirmation.set(null);
        if (this.editingItem() === id) this.cancelEditItem();
      },
    );
  }
}
