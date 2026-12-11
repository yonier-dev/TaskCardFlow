import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createLocalChecklist,
  addLocalItem,
  updateLocalItem,
  removeLocalItem,
} from '../../src/app/features/kanban/rest/checklist-draft';

import {
  planChecklist,
} from '../../src/app/features/kanban/rest/checklist-plan';

test('no genera operaciones si no hay cambios', () => {
  const original = createLocalChecklist('card-1', 'Pruebas');

  assert.deepEqual(planChecklist(original, original), []);
  assert.deepEqual(planChecklist(null, null), []);
});

test('crea checklist e item respetando dependencias', () => {
  const draft = addLocalItem(
    createLocalChecklist('card-1', 'Pruebas'),
    'Validar API',
  );

  assert.deepEqual(
    planChecklist(null, draft).map(op => op.kind),
    ['createChecklist', 'createItem'],
  );
});

test('crea el item antes de marcarlo completado', () => {
  let draft = addLocalItem(
    createLocalChecklist('card-1', 'Pruebas'),
    'Validar API',
  );

  draft = updateLocalItem(
    draft,
    draft.items[0].id,
    { completed: true },
  );

  assert.deepEqual(
    planChecklist(null, draft).map(op => op.kind),
    ['createChecklist', 'createItem', 'completeItem'],
  );
});

test('detecta cambios de descripcion y estado', () => {
  const original = addLocalItem(
    createLocalChecklist('card-1', 'Pruebas'),
    'Original',
  );

  const draft = updateLocalItem(
    original,
    original.items[0].id,
    { description: 'Nuevo', completed: true },
  );

  assert.deepEqual(
    planChecklist(original, draft).map(op => op.kind),
    ['editItem', 'completeItem'],
  );
});

test('no persiste items creados y descartados', () => {
  const original = createLocalChecklist('card-1', 'Pruebas');
  const added = addLocalItem(original, 'Temporal');
  const draft = removeLocalItem(added, added.items[0].id);

  assert.deepEqual(planChecklist(original, draft), []);
});

test('eliminar checklist no elimina items por separado', () => {
  const original = addLocalItem(
    createLocalChecklist('card-1', 'Pruebas'),
    'Item',
  );

  assert.deepEqual(
    planChecklist(original, null).map(op => op.kind),
    ['removeChecklist'],
  );
});

test('detecta renombrado y eliminacion de item', () => {
  const original = addLocalItem(
    createLocalChecklist('card-1', 'Pruebas'),
    'Item',
  );

  const draft = {
    ...original,
    name: 'Nuevo nombre',
    items: [],
  };

  assert.deepEqual(
    planChecklist(original, draft).map(op => op.kind),
    ['renameChecklist', 'removeItem'],
  );
});
