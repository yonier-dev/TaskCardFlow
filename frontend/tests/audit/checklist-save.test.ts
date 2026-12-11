import assert from 'node:assert/strict';
import { test } from 'node:test';
import { of, throwError } from 'rxjs';

import {
  checklistOperations,
} from '../../src/app/features/kanban/rest/checklist-save';

import {
  executeCardSave,
} from '../../src/app/features/kanban/rest/card-save';

import type {
  CollaborationHttp,
} from '../../src/app/features/kanban/rest/kanban-http';

test('resuelve los identificadores reales en orden', async () => {
  const calls: unknown[][] = [];

  const http = {
    createChecklist(cardId: string, name: string) {
      calls.push(['checklist', cardId, name]);

      return of({
        id: 'real-checklist',
        cardId,
        name,
        items: [],
      });
    },

    createItem(checklistId: string, description: string) {
      calls.push(['item', checklistId, description]);

      return of({
        id: 'real-item',
        checklistId,
        description,
        completed: false,
      });
    },

    setItemCompleted(id: string, completed: boolean) {
      calls.push(['complete', id, completed]);
      return of({});
    },
  } as unknown as CollaborationHttp;

  const operations = checklistOperations('card-1', [
    {
      kind: 'createChecklist',
      id: 'draft-checklist',
      name: 'Desarrollo',
    },
    {
      kind: 'createItem',
      id: 'draft-item',
      checklistId: 'draft-checklist',
      description: 'Validar API',
    },
    {
      kind: 'completeItem',
      id: 'draft-item',
      completed: true,
    },
  ], http);

  const result = await executeCardSave(
    operations, () => true,
  );

  assert.equal(result.status, 'saved');

  assert.deepEqual(calls, [
    ['checklist', 'card-1', 'Desarrollo'],
    ['item', 'real-checklist', 'Validar API'],
    ['complete', 'real-item', true],
  ]);
});

test('detiene operaciones dependientes ante un fallo', async () => {
  let itemCalls = 0;

  const http = {
    createChecklist() {
      return throwError(() => new Error('Sin conexión'));
    },

    createItem() {
      itemCalls++;
      return of({});
    },
  } as unknown as CollaborationHttp;

  const operations = checklistOperations('card-1', [
    {
      kind: 'createChecklist',
      id: 'draft-checklist',
      name: 'Desarrollo',
    },
    {
      kind: 'createItem',
      id: 'draft-item',
      checklistId: 'draft-checklist',
      description: 'Validar API',
    },
  ], http);

  const result = await executeCardSave(
    operations, () => true,
  );

  assert.equal(result.status, 'failed');
  assert.equal(result.review, true);
  assert.equal(itemCalls, 0);
  assert.equal(result.confirmed.length, 0);
});

test('rechaza identificadores temporales no resueltos', async () => {
  let calls = 0;

  const http = {
    setItemCompleted() {
      calls++;
      return of({});
    },
  } as unknown as CollaborationHttp;

  const operations = checklistOperations('card-1', [
    {
      kind: 'completeItem',
      id: 'draft-item',
      completed: true,
    },
  ], http);

  const result = await executeCardSave(
    operations, () => true,
  );

  assert.equal(result.status, 'failed');
  assert.equal(calls, 0);
});
