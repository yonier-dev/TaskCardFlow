import { Component, computed, inject, input, viewChild } from '@angular/core';
import { BoardMetricsMock } from '../../mocks/board-metrics.mock';
import { Dialog } from '../../shared/ui/dialog/dialog';

@Component({
  selector: 'app-board-metrics',
  imports: [Dialog],
  template: `
    <app-dialog #panel label="Métricas">
      @if (metrics(); as data) {
        <header>
          <h2>Métricas</h2>
          <button class="ui-button" type="button" autofocus (click)="panel.close()">Cerrar</button>
        </header>
        <dl class="summary">
          <div><dt>Tarjetas</dt><dd>{{ data.total }}</dd></div>
          <div><dt>Completadas</dt><dd aria-label="Sin datos">—</dd></div>
          <div><dt>En curso</dt><dd aria-label="Sin datos">—</dd></div>
        </dl>
        <section aria-label="Tarjetas por lista">
          <h3>Tarjetas por lista</h3>
          <ul>
            @for (row of data.rows; track row.id) {
              <li>
                <span>{{ row.name }}</span>
                <span class="bar" aria-hidden="true"><span [style.width.%]="row.relative"></span></span>
                <span>{{ row.count }}</span>
              </li>
            } @empty {
              <li>No hay listas activas.</li>
            }
          </ul>
        </section>
        <p>Completadas y En curso requieren estados de tarjeta definidos.</p>
      }
    </app-dialog>
  `,
  styles: `
    :host { --dialog-margin-block: min(205px, 33vh) auto; --dialog-max-height: calc(100% - min(205px, 33vh) - 16px); }
    @media (width < 768px) {
      :host { --dialog-margin-block: min(222px, 33vh) auto; --dialog-max-height: calc(100% - min(222px, 33vh) - 16px); }
    }
    header { display: flex; align-items: center; justify-content: space-between; gap: .5rem; }
    h2, h3, p, dl, dd, ul { margin: 0; }
    .summary { display: flex; flex-wrap: wrap; gap: 6px; }
    .summary div { display: flex; flex-direction: column-reverse; justify-content: space-between;
      gap: .4rem; min-height: 75px; border: 1px solid var(--color-border);
      border-radius: var(--radius-metric); background: var(--color-card); padding: 10px; }
    dt, p { font-size: var(--text-11); color: var(--color-muted); }
    dd { font-size: var(--text-24); font-weight: var(--weight-semibold); }
    h3 { margin-bottom: 12px; font-size: var(--text-14); }
    ul { display: grid; gap: 12px; list-style: none; padding: 0; }
    li { display: grid; grid-template-columns: minmax(0, max-content) minmax(36px, 96px) max-content;
      align-items: center; gap: 8px; font-size: var(--text-12); overflow-wrap: anywhere; }
    .bar, .bar > span { display: block; height: 8px; border-radius: var(--radius-badge); }
    .bar > span { background: var(--color-accent); }
  `,
})
export class BoardMetrics {
  private readonly store = inject(BoardMetricsMock);
  private readonly panel = viewChild.required<Dialog>('panel');
  readonly boardId = input.required<string>();
  readonly metrics = computed(() => this.store.forBoard(this.boardId()));

  open(trigger: HTMLElement): void {
    if (this.metrics()) this.panel().open(trigger);
  }
}
