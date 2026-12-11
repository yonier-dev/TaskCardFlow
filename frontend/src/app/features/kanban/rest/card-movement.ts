import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, inject, Injector, signal, viewChild } from '@angular/core';
import { Dialog } from '../../../shared/ui/dialog/dialog';
import type { BoardContext } from '../../boards/rest/board.dto';
import type { KanbanCard } from './kanban.dto';
import { KanbanState } from './kanban-state';

type List = BoardContext['lists'][number];
type Target = { listId: string; beforeId: string | null };

export function dropAnchor(cards: readonly KanbanCard[], hitId: string, upperHalf: boolean): string | null {
  const active = cards.filter((card) => !card.archived);
  const index = active.findIndex((card) => card.id === hitId);
  return index < 0 ? null : (active[index + (upperHalf ? 0 : 1)]?.id ?? null);
}

export function acceptsMove(list: List, sourceId: string): boolean {
  return !list.archived && (list.id === sourceId || (!!list.wip && !list.wip.full));
}

@Component({
  selector: 'app-rest-card-movement',
  imports: [Dialog],
  templateUrl: './card-movement.html',
  styleUrls: [
    './card-movement.css',
    './card-movement-choices.css',
  ],
})
export class CardMovement {
  readonly kanban = inject(KanbanState);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<Dialog>('moveDialog');
  private readonly intent = signal<object>({});
  readonly moving = signal<KanbanCard | null>(null);
  readonly dragging = signal<KanbanCard | null>(null);
  readonly target = signal<Target | null>(null);
  readonly destinationId = signal('');
  readonly beforeId = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  readonly review = signal(false);
  readonly lists = computed(() => this.kanban.context()?.lists.filter((list) => !list.archived) ?? []);
  readonly destination = computed(() => this.lists().find((list) => list.id === this.destinationId()));
  readonly anchors = computed(() => this.destination()?.cards.filter(
    (card) => !card.archived && card.id !== this.moving()?.id) ?? []);
  readonly allowed = acceptsMove;

  open(card: KanbanCard, trigger: HTMLElement): void {
    if (!this.kanban.canMove() || this.kanban.saving() || card.archived) return;
    const list = this.lists().find((entry) => entry.id === card.listId);
    if (!list) return;
    this.intent.set({});
    this.moving.set(card);
    this.destinationId.set(list.id);
    this.beforeId.set(dropAnchor(list.cards, card.id, false));
    this.error.set('');
    this.notice.set('');
    this.review.set(false);
    const intent = this.intent();
    afterNextRender(() => {
      if (this.intent() === intent) this.dialog().open(trigger);
    }, { injector: this.injector });
  }

  selectList(listId: string): void {
    this.destinationId.set(listId);
    this.beforeId.set(null);
    this.error.set('');
  }

  async confirm(): Promise<void> {
    const card = this.moving();
    const list = this.destination();
    if (!card || !list || this.review() || !acceptsMove(list, card.listId)) return;
    const intent = this.intent();
    const result = await this.move(card, { listId: list.id, beforeId: this.beforeId() });
    if (this.intent() !== intent) return;
    if (result.saved) {
      this.dialog().close();
      afterNextRender(() => {
        (this.document.getElementById('card-options-' + card.id)
          ?? this.document.getElementById('kanban-title'))?.focus();
      }, { injector: this.injector });
    } else {
      this.error.set(result.error ?? 'El movimiento ya no está disponible.');
      this.review.set(result.review ?? false);
    }
  }

  dismiss(): void {
    this.intent.set({});
    this.moving.set(null);
  }

  reset(): void {
    this.dialog()?.close();
    this.dismiss();
    this.endDrag();
    this.notice.set('');
  }

  startDrag(event: DragEvent, card: KanbanCard): void {
    if (!this.kanban.canMove() || this.kanban.saving() || card.archived || !event.dataTransfer) {
      event.preventDefault();
      return;
    }
    this.notice.set('');
    this.dragging.set(card);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.id);
    this.setDragPreview(event, card);
  }

  private setDragPreview(event: DragEvent, card: KanbanCard): void {
    if (!event.dataTransfer) return;

    const preview = this.document.createElement('div');

    preview.setAttribute('aria-hidden', 'true');

    Object.assign(preview.style, {
      position: 'fixed',
      top: '-1000px',
      left: '0',
      width: '280px',
      padding: '16px',
      boxSizing: 'border-box',
      border: '1px solid #7aa2f7',
      borderRadius: '12px',
      background: '#343b58',
      color: '#c0caf5',
      boxShadow: '0 12px 30px #0008',
      fontFamily: 'system-ui, sans-serif',
      pointerEvents: 'none',
      overflow: 'hidden',
      transform: this.document.defaultView
        ?.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'none' : 'rotate(-3deg)',
    });

    const caption = this.document.createElement('div');
    caption.textContent = 'MOVIENDO TARJETA';
    Object.assign(caption.style, {
      fontSize: '10px',
      letterSpacing: '.08em',
      fontWeight: '600',
      color: '#7aa2f7',
      marginBottom: '8px',
    });

    const title = this.document.createElement('div');
    title.textContent = card.title;
    Object.assign(title.style, {
      fontSize: '14px',
      fontWeight: '600',
      lineHeight: '1.5',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    });

    preview.append(caption, title);
    this.document.body.append(preview);

    try {
      event.dataTransfer.setDragImage(preview, 24, 24);
    } finally {
      this.document.defaultView?.setTimeout(
        () => preview.remove(), 0
      );
    }
  }

  dragOver(event: DragEvent, list: List): void {
    const target = this.targetAt(event, list);
    this.target.set(target);
    if (!target) {
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  leave(event: DragEvent): void {
    if (!(event.relatedTarget instanceof Node)
      || !(event.currentTarget instanceof HTMLElement)
      || !event.currentTarget.contains(event.relatedTarget)) this.target.set(null);
  }

  async drop(event: DragEvent, list: List): Promise<void> {
    const card = this.dragging();
    const target = this.targetAt(event, list);
    this.endDrag();
    if (!card || !target) return;
    event.preventDefault();
    const intent = {};
    this.intent.set(intent);
    const result = await this.move(card, target);
    if (this.intent() === intent) this.notice.set(result.error ?? (result.saved ? 'Movimiento confirmado.' : ''));
  }

  endDrag(): void {
    this.dragging.set(null);
    this.target.set(null);
  }

  private targetAt(event: DragEvent, list: List): Target | null {
    const card = this.dragging();
    if (!card || !this.kanban.canMove() || this.kanban.saving() || !acceptsMove(list, card.listId)) return null;
    const hit = event.target && event.target instanceof Element ? event.target.closest<HTMLElement>('[data-move-card]') : null;
    if (!hit) return { listId: list.id, beforeId: null };
    const bounds = hit.getBoundingClientRect();
    return { listId: list.id, beforeId: dropAnchor(
      list.cards, hit.dataset['moveCard'] ?? '', event.clientY < bounds.top + bounds.height / 2) };
  }

  private move(card: KanbanCard, target: Target) {
    return this.kanban.moveCard(card.id, {
      sourceId: card.listId, destinationId: target.listId, beforeId: target.beforeId,
    });
  }
}
