import { inject, Injectable, signal } from '@angular/core';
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
    return true;
  }

  renameChecklist(context: CardContext, name: string): boolean {
    const checklist = this.checklist(context);
    if (!checklist || !this.admin(context) || !this.validName(name)) return false;
    this.save({ ...checklist, name: name.trim() });
    return true;
  }

  removeChecklist(context: CardContext): boolean {
    if (!this.admin(context) || !this.checklists().has(context.cardId)) return false;
    this.checklists.update((all) => {
      const next = new Map(all);
      next.delete(context.cardId);
      return next;
    });
    return true;
  }

  addItem(context: CardContext, description: string): boolean {
    const checklist = this.checklist(context);
    if (!checklist || !this.admin(context) || !description.trim()) return false;

    const item: ChecklistItem = {
      id: crypto.randomUUID(), checklistId: checklist.id, description: description.trim(), completed: false,
    };
    this.save({ ...checklist, items: [...checklist.items, item] });
    return true;
  }

  editItem(context: CardContext, itemId: string, description: string): boolean {
    if (!this.admin(context) || !description.trim()) return false;
    return this.changeItem(context, itemId, (item) => ({ ...item, description: description.trim() }));
  }

  setCompleted(context: CardContext, itemId: string, completed: boolean): boolean {
    if (!this.collaborator(context)) return false;
    return this.changeItem(context, itemId, (item) => ({ ...item, completed }));
  }

  removeItem(context: CardContext, itemId: string): boolean {
    if (!this.admin(context)) return false;
    return this.changeItem(context, itemId, () => null);
  }

  publish(context: CardContext, content: string): boolean {
    const user = this.auth.user();
    if (!user || !this.collaborator(context) || !content.trim()) return false;

    const comment: CardComment = {
      id: crypto.randomUUID(), cardId: context.cardId, authorId: user.id,
      content: content.trim(), createdAt: new Date().toISOString(),
    };
    this.comments.update((all) => new Map(all).set(context.cardId, [...(all.get(context.cardId) ?? []), comment]));
    return true;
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
  ): boolean {
    const checklist = this.checklist(context);
    if (!checklist?.items.some((item) => item.id === id)) return false;

    this.save({
      ...checklist,
      items: checklist.items.flatMap((item) => {
        const updated = item.id === id ? change(item) : item;
        return updated ? [updated] : [];
      }),
    });
    return true;
  }

  private save(checklist: Checklist): void {
    this.checklists.update((all) => new Map(all).set(checklist.cardId, checklist));
  }
}
