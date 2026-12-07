import { Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { CardActivityMock, CardContext } from '../../../../mocks/card-activity.mock';
import { BoardsMock } from '../../../../mocks/boards.mock';
import { CardComment, ChecklistItem, CHECKLIST_NAME_LIMIT } from '../../../../models/card-collaboration';

@Component({
  selector: 'app-card-activity',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './activity.html',
  styleUrl: './activity.css',
})
export class CardActivity {
  private readonly store = inject(CardActivityMock);
  private readonly boards = inject(BoardsMock);

  readonly context = input.required<CardContext>();
  readonly role = computed(() => this.boards.activeBoard(this.context().boardId)?.role);
  readonly admin = computed(() => this.role() === 'ADMIN');
  readonly collaborator = computed(() => this.admin() || this.role() === 'MIEMBRO');
  readonly checklist = computed(() => this.store.checklist(this.context()));
  readonly comments = computed(() => this.store.commentsFor(this.context()));
  readonly completed = computed(() => this.checklist()?.items.filter((item) => item.completed).length ?? 0);
  readonly name = new FormControl('', { nonNullable: true });
  readonly itemText = new FormControl('', { nonNullable: true });
  readonly comment = new FormControl('', { nonNullable: true });
  readonly renaming = signal(false);
  readonly editing = signal<ChecklistItem | null>(null);
  readonly deleting = signal<{ item?: ChecklistItem } | null>(null);
  readonly checklistMessage = signal('');
  readonly checklistError = signal('');
  readonly commentMessage = signal('');
  readonly commentError = signal('');
  readonly limit = CHECKLIST_NAME_LIMIT;
  readonly formatTime = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });

  startRename(): void {
    this.name.setValue(this.checklist()?.name ?? '');
    this.renaming.set(true);
    this.clearChecklistFeedback();
  }

  discardRename(): void {
    this.renaming.set(false);
    this.name.reset();
    this.clearChecklistFeedback();
  }

  saveChecklist(event: Event): void {
    event.preventDefault();
    const name = this.name.value.trim();
    this.clearChecklistFeedback();
    if (!name || name.length > this.limit) {
      this.checklistError.set('Introduce un nombre de hasta 120 caracteres.');
      return;
    }
    const renaming = this.renaming();
    const saved = renaming ? this.store.renameChecklist(this.context(), name) : this.store.createChecklist(this.context(), name);
    if (!this.report(saved, renaming ? 'Checklist actualizado.' : 'Checklist creado.')) return;
    this.renaming.set(false);
    this.name.reset();
  }

  startEdit(item: ChecklistItem): void {
    this.editing.set(item);
    this.itemText.setValue(item.description);
    this.clearChecklistFeedback();
  }

  discardItem(): void {
    this.editing.set(null);
    this.itemText.reset();
    this.clearChecklistFeedback();
  }

  saveItem(event: Event): void {
    event.preventDefault();
    const text = this.itemText.value.trim();
    this.clearChecklistFeedback();
    if (!text) {
      this.checklistError.set('Introduce la descripción del elemento.');
      return;
    }
    const item = this.editing();
    const saved = item ? this.store.editItem(this.context(), item.id, text) : this.store.addItem(this.context(), text);
    if (!this.report(saved, item ? 'Elemento actualizado.' : 'Elemento añadido.')) return;
    this.editing.set(null);
    this.itemText.reset();
  }

  toggle(item: ChecklistItem, input: HTMLInputElement): void {
    if (!this.report(this.store.setCompleted(this.context(), item.id, input.checked),
      input.checked ? 'Elemento completado.' : 'Elemento pendiente.')) {
      input.checked = item.completed;
    }
  }

  confirmRemoval(): void {
    const action = this.deleting();
    if (!action) return;
    const saved = action.item
      ? this.store.removeItem(this.context(), action.item.id)
      : this.store.removeChecklist(this.context());
    if (!this.report(saved, action.item ? 'Elemento eliminado.' : 'Checklist eliminado.')) return;

    this.deleting.set(null);
    this.renaming.set(false);
    this.editing.set(null);
    this.name.reset();
    this.itemText.reset();
  }

  publish(event: Event): void {
    event.preventDefault();
    this.commentError.set('');
    this.commentMessage.set('');
    const content = this.comment.value.trim();
    if (!content) {
      this.commentError.set('Escribe un comentario antes de publicarlo.');
      return;
    }
    if (!this.store.publish(this.context(), content)) {
      this.commentError.set('No se pudo publicar el comentario.');
      return;
    }
    this.comment.reset();
    this.commentMessage.set('Comentario publicado.');
  }

  displayTime(instant: string): string {
    return this.formatTime.format(new Date(instant));
  }

  authorName(comment: CardComment): string {
    return this.store.authorName(comment);
  }

  private clearChecklistFeedback(): void {
    this.checklistError.set('');
    this.checklistMessage.set('');
  }

  private report(success: boolean, message: string): boolean {
    this.checklistError.set(success ? '' : 'No se pudo guardar el cambio en esta tarjeta.');
    this.checklistMessage.set(success ? message : '');
    return success;
  }
}
