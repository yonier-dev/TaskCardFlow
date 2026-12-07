import { Card } from '../../models/card';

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

export function filterCards(cards: readonly Card[], criteria: CardCriteria, today: string): readonly Card[] {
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
