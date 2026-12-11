import { computed, linkedSignal, type Signal } from '@angular/core';
import { Card, CARD_PRIORITIES } from '../../models/card';

export type FilterCategory = 'assignees' | 'labels' | 'priorities' | 'due';
export interface CardCriteria {
  readonly query: string;
  readonly assignees: readonly string[];
  readonly labels: readonly string[];
  readonly priorities: readonly string[];
  readonly due: readonly string[];
}

export function emptyCriteria(): CardCriteria {
  return { query: '', assignees: [], labels: [], priorities: [], due: [] };
}

function normalized(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
}

export function hasCriteria(criteria: CardCriteria): boolean {
  return !!normalized(criteria.query) || !!(
    criteria.assignees.length || criteria.labels.length || criteria.priorities.length || criteria.due.length
  );
}

export function filterCards<T extends Card>(cards: readonly T[], criteria: CardCriteria, today: string): readonly T[] {
  const query = normalized(criteria.query);
  return cards.filter((card) => {
    const day = card.dueAt?.slice(0, 10);
    const due = !day ? 'none' : day < today ? 'overdue' : day === today ? 'today' : 'upcoming';
    return (!query || normalized(card.title).includes(query) || normalized(card.description ?? '').includes(query))
      && (!criteria.assignees.length || criteria.assignees.some((id) => card.assigneeIds.includes(id)))
      && (!criteria.labels.length || criteria.labels.some((id) => card.labelIds.includes(id)))
      && (!criteria.priorities.length || (card.priority !== null && criteria.priorities.includes(card.priority)))
      && (!criteria.due.length || criteria.due.includes(due));
  });
}


type FilterOption = { readonly id: string; readonly name: string };
type FilterScope = {
  readonly boardId: string | undefined;
  readonly people: readonly FilterOption[];
  readonly labels: readonly FilterOption[];
};

export function createCardFilters<T extends Card>(
  scope: Signal<FilterScope>,
  cards: Signal<ReadonlyMap<string, readonly T[]>>,
) {
  const criteria = linkedSignal<FilterScope, CardCriteria>({
    source: scope,
    computation: (options, previous) => {
      if (!previous || previous.source.boardId !== options.boardId) return emptyCriteria();

      const people = new Set(options.people.map(({ id }) => id));
      const labels = new Set(options.labels.map(({ id }) => id));
      return {
        ...previous.value,
        assignees: previous.value.assignees.filter((id) => people.has(id)),
        labels: previous.value.labels.filter((id) => labels.has(id)),
      };
    },
  });
  const active = computed(() => hasCriteria(criteria()));
  const shown = computed(() => {
    const all = cards();
    if (!active()) return all;

    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map((part) => String(part).padStart(2, '0')).join('-');
    return new Map([...all].map(([id, list]) => [id, filterCards(list, criteria(), today)]));
  });
  const count = computed(() => [...shown().values()].reduce((sum, list) => sum + list.length, 0));
  const groups = computed(() => [
    { key: 'assignees', name: 'Responsable', options: scope().people },
    { key: 'labels', name: 'Etiqueta', options: scope().labels },
    { key: 'due', name: 'Vencimiento', options: [
      { id: 'overdue', name: 'Vencidas' }, { id: 'today', name: 'Hoy' },
      { id: 'upcoming', name: 'Próximas' }, { id: 'none', name: 'Sin vencimiento' },
    ] },
    { key: 'priorities', name: 'Prioridad', options: CARD_PRIORITIES.map((name) => ({ id: name, name })) },
  ] satisfies { key: FilterCategory; name: string; options: readonly FilterOption[] }[]);

  return {
    criteria: criteria.asReadonly(), active, shown, count, groups,
    setQuery: (query: string) => criteria.update((value) => ({ ...value, query })),
    toggle: (key: FilterCategory, id: string) => criteria.update((value) => ({
      ...value, [key]: value[key].includes(id) ? value[key].filter((entry) => entry !== id) : [...value[key], id],
    })),
    clear: (key: FilterCategory) => criteria.update((value) => ({ ...value, [key]: [] })),
    reset: () => criteria.set(emptyCriteria()),
  };
}
