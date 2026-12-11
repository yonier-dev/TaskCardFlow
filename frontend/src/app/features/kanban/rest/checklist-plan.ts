import type {
  Checklist,
} from '../../../models/card-collaboration';

export type ChecklistChange =
  | { kind: 'createChecklist'; id: string; name: string }
  | { kind: 'renameChecklist'; id: string; name: string }
  | { kind: 'removeChecklist'; id: string }
  | { kind: 'createItem'; id: string; checklistId: string; description: string }
  | { kind: 'editItem'; id: string; description: string }
  | { kind: 'completeItem'; id: string; completed: boolean }
  | { kind: 'removeItem'; id: string };

export function planChecklist(
  original: Checklist | null,
  draft: Checklist | null,
): ChecklistChange[] {
  const operations: ChecklistChange[] = [];

  if (original && (!draft || original.id !== draft.id)) {
    operations.push({
      kind: 'removeChecklist',
      id: original.id,
    });

    original = null;
  }

  if (!draft) return operations;

  if (!original) {
    operations.push({
      kind: 'createChecklist',
      id: draft.id,
      name: draft.name,
    });
  } else if (original.name !== draft.name) {
    operations.push({
      kind: 'renameChecklist',
      id: draft.id,
      name: draft.name,
    });
  }

  const previous = new Map(
    (original?.items ?? []).map(item => [item.id, item])
  );

  const current = new Set(
    draft.items.map(item => item.id)
  );

  for (const item of original?.items ?? []) {
    if (!current.has(item.id)) {
      operations.push({
        kind: 'removeItem',
        id: item.id,
      });
    }
  }

  for (const item of draft.items) {
    const old = previous.get(item.id);

    if (!old) {
      operations.push({
        kind: 'createItem',
        id: item.id,
        checklistId: draft.id,
        description: item.description,
      });
    } else if (old.description !== item.description) {
      operations.push({
        kind: 'editItem',
        id: item.id,
        description: item.description,
      });
    }

    if ((old?.completed ?? false) !== item.completed) {
      operations.push({
        kind: 'completeItem',
        id: item.id,
        completed: item.completed,
      });
    }
  }

  return operations;
}
