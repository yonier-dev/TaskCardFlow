import { firstValueFrom } from 'rxjs';
import type { CollaborationHttp } from './kanban-http';
import type { ChecklistChange } from './checklist-plan';
import type { SaveOperation } from './card-save';

export function checklistOperations(
  cardId: string,
  changes: readonly ChecklistChange[],
  http: CollaborationHttp,
): SaveOperation[] {
  const ids = new Map<string, string>();

  function resolve(id: string): string {
    const resolved = ids.get(id) ?? id;

    if (resolved.startsWith('draft-')) {
      throw new Error('Identificador temporal sin resolver.');
    }

    return resolved;
  }

  return changes.map((change, index) => ({
    id: `checklist:${index}:${change.kind}`,
    label: change.kind,

    execute: async () => {
      switch (change.kind) {
        case 'createChecklist': {
          const created = await firstValueFrom(
            http.createChecklist(cardId, change.name),
          );

          if (!created?.id || created.cardId !== cardId) {
            throw new Error('Respuesta de checklist inválida.');
          }

          ids.set(change.id, created.id);
          break;
        }

        case 'renameChecklist':
          await firstValueFrom(
            http.renameChecklist(resolve(change.id), change.name),
          );
          break;

        case 'removeChecklist':
          await firstValueFrom(
            http.removeChecklist(resolve(change.id)),
          );
          break;

        case 'createItem': {
          const checklistId = resolve(change.checklistId);

          const created = await firstValueFrom(
            http.createItem(checklistId, change.description),
          );

          if (!created?.id || created.checklistId !== checklistId) {
            throw new Error('Respuesta de ítem inválida.');
          }

          ids.set(change.id, created.id);
          break;
        }

        case 'editItem':
          await firstValueFrom(
            http.editItem(resolve(change.id), change.description),
          );
          break;

        case 'completeItem':
          await firstValueFrom(
            http.setItemCompleted(
              resolve(change.id),
              change.completed,
            ),
          );
          break;

        case 'removeItem':
          await firstValueFrom(
            http.removeItem(resolve(change.id)),
          );
          break;
      }

      return { saved: true };
    },
  }));
}
