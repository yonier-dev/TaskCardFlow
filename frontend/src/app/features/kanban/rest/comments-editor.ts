import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { KanbanState } from './kanban-state';

@Component({
  selector: 'app-rest-comments-editor',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './comments-editor.html',
  styleUrl: './comments-editor.css',
})
export class CommentsEditor {
  readonly state = inject(KanbanState);

  readonly detail = computed(() => this.state.detail().data);
  readonly comments = computed(() => this.detail()?.comments ?? []);

  readonly localMode = input(false);
  readonly pending = signal<readonly string[]>([]);
  readonly content = signal('');

  removePending(index: number): void {
    if (this.state.saving()) return;
    this.pending.update(items =>
      items.filter((_, i) => i !== index)
    );
  }

  resetDraft(): void {
    this.pending.set([]);
    this.content.set('');
    this.error.set('');
    this.notice.set('');
  }
  readonly error = signal('');
  readonly notice = signal('');

  async publish(): Promise<void> {
    const cardId = this.detail()?.card.id;
    const content = this.content().trim();

    if (
      !cardId ||
      !content ||
      !this.state.canEditCards() ||
      this.state.saving()
    ) return;

    this.error.set('');
    this.notice.set('');

    if (this.localMode()) {
      this.pending.update(items => [...items, content]);
      this.content.set('');
      this.notice.set('Comentario pendiente de guardar.');
      return;
    }

    const result = await this.state.createComment(cardId, content);

    if (result.saved) {
      this.content.set('');
      this.notice.set('Comentario publicado.');
    } else {
      this.error.set(
        result.error ?? 'No se pudo publicar el comentario.'
      );
    }
  }
}
