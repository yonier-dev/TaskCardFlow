import type {
  Checklist,
  ChecklistItem,
} from '../../../models/card-collaboration';

export function temporaryId(): string {
  return 'draft-' + crypto.randomUUID();
}

export function createLocalChecklist(
  cardId: string,
  name: string,
): Checklist {
  return {
    id: temporaryId(),
    cardId,
    name: name.trim(),
    items: [],
  };
}

export function addLocalItem(
  checklist: Checklist,
  description: string,
): Checklist {
  const item: ChecklistItem = {
    id: temporaryId(),
    checklistId: checklist.id,
    description: description.trim(),
    completed: false,
  };

  return {
    ...checklist,
    items: [...checklist.items, item],
  };
}

export function updateLocalItem(
  checklist: Checklist,
  id: string,
  changes: Partial<
    Pick<ChecklistItem, 'description' | 'completed'>
  >,
): Checklist {
  return {
    ...checklist,
    items: checklist.items.map(item =>
      item.id === id ? { ...item, ...changes } : item
    ),
  };
}

export function removeLocalItem(
  checklist: Checklist,
  id: string,
): Checklist {
  return {
    ...checklist,
    items: checklist.items.filter(item => item.id !== id),
  };
}

export function checklistChanged(
  original: Checklist | null,
  current: Checklist | null,
): boolean {
  if (!original || !current) {
    return original !== current;
  }

  if (
    original.id !== current.id ||
    original.name !== current.name ||
    original.items.length !== current.items.length
  ) return true;

  return current.items.some(item => {
    const previous = original.items.find(
      value => value.id === item.id
    );

    return !previous ||
      previous.description !== item.description ||
      previous.completed !== item.completed;
  });
}
