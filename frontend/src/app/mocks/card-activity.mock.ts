import { inject, Injectable, signal } from '@angular/core';
import { HistoryMock } from './history.mock';
import { CardComment, Checklist, ChecklistItem, CHECKLIST_NAME_LIMIT } from '../models/card-collaboration';
import { AuthMock } from './auth.mock';
import { BoardsMock } from './boards.mock';
import { CardsMock } from './cards.mock';

export interface CardContext {
  readonly boardId: string;
  readonly listId: string;
  readonly cardId: string;
}

@Injectable({ providedIn: 'root' })
export class CardActivityMock {
  private readonly history = inject(HistoryMock);
  private readonly auth = inject(AuthMock);
  private readonly boards = inject(BoardsMock);
  private readonly cards = inject(CardsMock);
  private readonly checklists = signal<ReadonlyMap<string, Checklist>>(new Map());
  private readonly comments = signal<ReadonlyMap<string, readonly CardComment[]>>(new Map());

  checklist(context: CardContext): Checklist | undefined {
    return this.canAccess(context) ? this.checklists().get(context.cardId) : undefined;
  }

  commentsFor(context: CardContext): readonly CardComment[] {
    return this.canAccess(context) ? this.comments().get(context.cardId) ?? [] : [];
  }

  authorName(comment: CardComment): string {
    return this.auth.registeredUserById(comment.authorId)?.name ?? 'Usuario';
  }

  createChecklist(context: CardContext, name: string): boolean {
    if (!this.admin(context) || !this.validName(name) || this.checklists().has(context.cardId)) return false;
    this.save({ id: crypto.randomUUID(), cardId: context.cardId, name: name.trim(), items: [] });
    this.record(context, 'CHECKLIST_CREADO', 'creó el checklist');
    return true;
  }

  renameChecklist(context: CardContext, name: string): boolean {
    const checklist = this.checklist(context);
    if (!checklist || !this.admin(context) || !this.validName(name)) return false;
    if (checklist.name === name.trim()) return true;
    this.save({ ...checklist, name: name.trim() });
    this.record(context, 'CHECKLIST_EDITADO', 'renombró el checklist');
    return true;
  }

  removeChecklist(context: CardContext): boolean {
    if (!this.admin(context) || !this.checklists().has(context.cardId)) return false;
    this.checklists.update((all) => {
      const next = new Map(all);
      next.delete(context.cardId);
      return next;
    });
    this.record(context, 'CHECKLIST_ELIMINADO', 'eliminó el checklist');
    return true;
  }

  addItem(context: CardContext, description: string): boolean {
    const checklist = this.checklist(context);
    if (!checklist || !this.admin(context) || !description.trim()) return false;

    const item: ChecklistItem = {
      id: crypto.randomUUID(), checklistId: checklist.id, description: description.trim(), completed: false,
    };
    this.save({ ...checklist, items: [...checklist.items, item] });
    this.record(context, 'ITEM_AGREGADO', 'añadió un ítem');
    return true;
  }

  editItem(context: CardContext, itemId: string, description: string): boolean {
    if (!this.admin(context) || !description.trim()) return false;
    return this.changeItem(context, itemId, (item) => item.description === description.trim() ? item : { ...item, description: description.trim() },
      'ITEM_EDITADO', 'editó un ítem');
  }

  setCompleted(context: CardContext, itemId: string, completed: boolean): boolean {
    if (!this.collaborator(context)) return false;
    return this.changeItem(context, itemId, (item) => item.completed === completed ? item : { ...item, completed },
      'ITEM_MARCADO', completed ? 'completó un ítem' : 'desmarcó un ítem');
  }

  removeItem(context: CardContext, itemId: string): boolean {
    if (!this.admin(context)) return false;
    return this.changeItem(context, itemId, () => null, 'ITEM_ELIMINADO', 'eliminó un ítem');
  }

  publish(context: CardContext, content: string): boolean {
    const user = this.auth.user();
    if (!user || !this.collaborator(context) || !content.trim()) return false;

    const comment: CardComment = {
      id: crypto.randomUUID(), cardId: context.cardId, authorId: user.id,
      content: content.trim(), createdAt: new Date().toISOString(),
    };
    this.comments.update((all) => new Map(all).set(context.cardId, [...(all.get(context.cardId) ?? []), comment]));
    this.record(context, 'COMENTARIO_PUBLICADO', 'publicó un comentario');
    return true;
  }

  private record({ boardId, listId, cardId }: CardContext, action: string, verb: string): void {
    const card = this.cards.activeCard(boardId, listId, cardId);
    if (card) this.history.record(boardId, action, verb + ' en «' + card.title + '».', cardId);
  }

  private canAccess({ boardId, listId, cardId }: CardContext): boolean {
    return !!this.cards.activeCard(boardId, listId, cardId);
  }

  private admin(context: CardContext): boolean {
    return this.boards.activeBoard(context.boardId)?.role === 'ADMIN' && this.canAccess(context);
  }

  private collaborator(context: CardContext): boolean {
    const role = this.boards.activeBoard(context.boardId)?.role;
    return (role === 'ADMIN' || role === 'MIEMBRO') && this.canAccess(context);
  }

  private validName(name: string): boolean {
    return !!name.trim() && name.trim().length <= CHECKLIST_NAME_LIMIT;
  }

  private changeItem(
    context: CardContext, id: string, change: (item: ChecklistItem) => ChecklistItem | null,
    action: string, verb: string,
  ): boolean {
    const checklist = this.checklist(context);
    const current = checklist?.items.find((item) => item.id === id);
    if (!checklist || !current) return false;
    const next = change(current);
    if (next === current) return true;

    this.save({ ...checklist, items: checklist.items.flatMap((item) => item !== current ? [item] : next ? [next] : []) });
    this.record(context, action, verb);
    return true;
  }

  private save(checklist: Checklist): void {
    this.checklists.update((all) => new Map(all).set(checklist.cardId, checklist));
  }
}
