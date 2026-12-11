import { Component, computed, inject, input, viewChild } from '@angular/core';
import { AUTH_MODE } from '../../core/auth/auth.models';
import { BoardsState } from '../boards/rest/boards-state';
import { BoardMetricsMock } from '../../mocks/board-metrics.mock';
import { Dialog } from '../../shared/ui/dialog/dialog';

@Component({
  selector: 'app-board-metrics',
  imports: [Dialog],
  templateUrl: './board-metrics.html',
  styleUrl: './board-metrics.css',
})
export class BoardMetrics {
  readonly state = inject(AUTH_MODE) === 'rest' ? inject(BoardsState) : null;
  private readonly store = this.state ? null : inject(BoardMetricsMock);
  private readonly panel = viewChild.required<Dialog>('panel');
  readonly boardId = input.required<string>();
  readonly metrics = computed(() => this.state ? this.state.metrics().data : this.store?.forBoard(this.boardId()));

  readonly colors = [
    '#7aa2f7', '#bb9af7', '#7dcfff',
    '#9ece6a', '#e0af68', '#f7768e',
    '#2ac3de', '#ff9e64',
  ];

  readonly distribution = computed(() => {
    const data = this.metrics();
    return (data?.rows ?? []).map((row, index) => ({
      ...row,
      color: this.colors[index % this.colors.length],
      percentage: data?.total ? row.count / data.total * 100 : 0,
    }));
  });

  readonly average = computed(() => {
    const data = this.metrics();
    return data?.rows.length
      ? (data.total / data.rows.length).toFixed(1)
      : '0';
  });

  readonly chart = computed(() => {
    const rows = this.distribution();
    if (!rows.some(row => row.count > 0)) return 'var(--color-border)';

    let offset = 0;
    const segments = rows.filter(row => row.count > 0).map(row => {
      const start = offset;
      offset += row.percentage;
      return `${row.color} ${start}% ${offset}%`;
    });

    return `conic-gradient(${segments.join(', ')})`;
  });

  readonly capacity = computed(() => {
    const context = this.state?.context();
    const data = context?.data;

    if (!data || context.loading || context.error ||
        data.board.id !== this.boardId() ||
        data.board.role !== 'ADMIN' || data.board.archived) return [];

    const report = this.metrics();
    if (!report) return [];

    const activeIds = new Set(report.rows.map(row => row.id));

    return data.lists
      .filter(list => activeIds.has(list.id) && list.wip)
      .map(list => {
        const wip = list.wip!;
        return {
          id: list.id,
          name: list.name,
          count: wip.activeCount,
          limit: wip.limit,
          available: wip.available,
          full: wip.full,
          percentage: wip.limit
            ? Math.min(100, wip.activeCount / wip.limit * 100)
            : 0,
        };
      });
  });

  readonly saturated = computed(() =>
    this.capacity().filter(row => row.full).length
  );

  readonly activeContext = computed(() => {
    const context = this.state?.context();
    const data = context?.data;

    if (!data || context.loading || context.error ||
        data.board.id !== this.boardId() ||
        data.board.role !== 'ADMIN' ||
        data.board.archived || !this.metrics()) {
      return null;
    }

    return data;
  });

  readonly activeCards = computed(() =>
    this.activeContext()?.lists
      .filter(list => !list.archived)
      .flatMap(list => list.cards.filter(card => !card.archived))
      ?? []
  );

  readonly assignment = computed(() => {
    const cards = this.activeCards();
    const total = cards.length;
    const assigned = cards.filter(
      card => card.assigneeIds.length > 0
    ).length;

    return {
      total,
      assigned,
      unassigned: total - assigned,
      percentage: total ? assigned / total * 100 : 0,
    };
  });

  readonly workload = computed(() => {
    const data = this.activeContext();
    if (!data) return [];

    const cards = this.activeCards();

    return data.people.map(person => ({
      id: person.id,
      name: person.name,
      count: cards.filter(card =>
        card.assigneeIds.includes(person.userId)
      ).length,
    })).sort((a, b) =>
      b.count - a.count || a.name.localeCompare(b.name)
    );
  });

  readonly workloadMax = computed(() =>
    Math.max(1, ...this.workload().map(row => row.count))
  );

  readonly priorities = computed(() => {
    const cards = this.activeCards();
    const options = [
      { value: 'Alta', name: 'Alta', color: '#f7768e' },
      { value: 'Media', name: 'Media', color: '#e0af68' },
      { value: 'Baja', name: 'Baja', color: '#9ece6a' },
      { value: null, name: 'Sin prioridad', color: '#565f89' },
    ];

    return options.map(option => {
      const count = cards.filter(
        card => card.priority === option.value
      ).length;

      return {
        ...option,
        count,
        percentage: cards.length
          ? count / cards.length * 100
          : 0,
      };
    });
  });

  open(trigger: HTMLElement): void {
    if (this.state ? this.state.context().data?.board.role !== 'ADMIN' : !this.metrics()) return;
    this.load();
    this.panel().open(trigger);
  }

  load(): void {
    void this.state?.loadMetrics(this.boardId());
  }
}
