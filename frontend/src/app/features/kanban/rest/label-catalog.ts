import { Component, inject, signal } from '@angular/core';
import { LABEL_NAME_LIMIT, type BoardLabel } from '../../../models/card-collaboration';
import { KanbanState } from './kanban-state';

type Edit = { original?: BoardLabel; name: string; color: string };

@Component({
  selector: 'app-rest-label-catalog',
  styleUrl: '../cards/labels/labels.css',
  template: `
    <details class="catalog">
      <summary>Etiquetas del tablero</summary>
      @if (state.context(); as context) {
        @for (label of context.labels; track label.id) {
          <div class="row label-row">
            <span class="swatch" [style.background]="label.color" aria-hidden="true"></span>
            <span class="name">{{ label.name }}</span>
            @if (state.admin()) {
              <button type="button" class="ui-button" [disabled]="state.saving()" (click)="begin(label)">Editar {{ label.name }}</button>
              <button type="button" class="ui-button" [disabled]="state.saving()" (click)="askRemove(label)">Eliminar {{ label.name }}</button>
            }
          </div>
        } @empty { <p>Sin etiquetas.</p> }
      }
      @if (state.admin()) {
        @if (draft(); as edit) {
          <form class="editor" (submit)="$event.preventDefault(); save()" novalidate>
            <fieldset [disabled]="state.saving()">
              <legend>{{ edit.original ? 'Editar etiqueta' : 'Crear etiqueta' }}</legend>
              <label class="ui-field">Nombre de la etiqueta
                <input class="ui-input" [maxLength]="nameLimit" [value]="edit.name"
                  (input)="update({ name: $event.target.value })">
              </label>
              <label class="ui-field">Color de la etiqueta
                <input type="color" [value]="edit.color" (input)="update({ color: $event.target.value })">
              </label>
              <button type="submit" class="ui-button ui-button--primary">Guardar etiqueta</button>
              <button type="button" class="ui-button" (click)="draft.set(null)">Cancelar</button>
            </fieldset>
          </form>
        } @else if (deleting(); as label) {
          <p>¿Eliminar “{{ label.name }}” del tablero y de todas sus tarjetas?</p>
          <button type="button" class="ui-button ui-button--danger" [disabled]="state.saving()"
            (click)="remove(label)">Eliminar etiqueta</button>
          <button type="button" class="ui-button" [disabled]="state.saving()" (click)="deleting.set(null)">Cancelar</button>
        } @else {
          <button type="button" class="ui-button" [disabled]="state.saving()" (click)="begin()">Crear etiqueta</button>
        }
      }
      @if (message()) { <p role="status">{{ message() }}</p> }
    </details>
  `,
})
export class LabelCatalog {
  readonly state = inject(KanbanState);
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
