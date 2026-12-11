import { Component, inject, signal, viewChild } from '@angular/core';
import { LABEL_NAME_LIMIT, type BoardLabel } from '../../../models/card-collaboration';
import { Dialog } from '../../../shared/ui/dialog/dialog';
import { KanbanState } from './kanban-state';

type Edit = { original?: BoardLabel; name: string; color: string };

@Component({
  selector: 'app-rest-label-catalog',
  imports: [Dialog],
  templateUrl: './label-catalog.html',
  styleUrl: './label-catalog.css',
})
export class LabelCatalog {
  readonly state = inject(KanbanState);
  private readonly panel = viewChild.required<Dialog>('panel');

  readonly palette = [
    '#8CA9F8', '#2563EB', '#7DCFFF', '#9ECE6A',
    '#15803D', '#E0AF68', '#FF9E64', '#F7768E',
    '#BB9AF7', '#A9B1D6'
  ];

  open(trigger: HTMLElement): void {
    this.reset();
    this.panel().open(trigger);
  }

  reset(): void {
    this.draft.set(null);
    this.deleting.set(null);
    this.message.set('');
  }

  readonly nameLimit = LABEL_NAME_LIMIT;
  readonly draft = signal<Edit | null>(null);
  readonly deleting = signal<BoardLabel | null>(null);
  readonly message = signal('');

  begin(original?: BoardLabel): void {
    this.deleting.set(null);
    this.draft.set({ original, name: original?.name ?? '', color: original?.color ?? '#8CA9F8' });
    this.message.set('');
  }

  update(changes: Partial<Pick<Edit, 'name' | 'color'>>): void {
    this.draft.update((draft) => draft && { ...draft, ...changes });
  }

  askRemove(label: BoardLabel): void {
    this.draft.set(null);
    this.deleting.set(label);
    this.message.set('');
  }

  async save(): Promise<void> {
    const draft = this.draft();
    if (!draft || this.state.saving()) return;
    const result = await this.state.saveLabel(draft, draft.original);
    if (this.draft() !== draft) return;
    if (result.saved) this.draft.set(null);
    this.message.set(result.saved ? 'Etiqueta guardada.' : result.error ?? '');
  }

  async remove(label: BoardLabel): Promise<void> {
    if (this.state.saving()) return;
    const result = await this.state.removeLabel(label.id);
    if (this.deleting() !== label) return;
    if (result.saved) this.deleting.set(null);
    this.message.set(result.saved ? 'Etiqueta eliminada.' : result.error ?? '');
  }
}
