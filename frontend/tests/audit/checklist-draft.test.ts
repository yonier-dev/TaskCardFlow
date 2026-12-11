import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  createLocalChecklist,
  addLocalItem,
  updateLocalItem,
  removeLocalItem,
  checklistChanged,
} from '../../src/app/features/kanban/rest/checklist-draft';

test('crea checklist con identificador temporal', () => {
  const checklist = createLocalChecklist('card-1', ' Pruebas ');
  assert.equal(checklist.name, 'Pruebas');
  assert.ok(checklist.id.startsWith('draft-'));
  assert.equal(checklist.items.length, 0);
});

test('añade items sin modificar el original', () => {
  const original = createLocalChecklist('card-1', 'Pruebas');
  const draft = addLocalItem(original, ' Revisar API ');

  assert.equal(original.items.length, 0);
  assert.equal(draft.items.length, 1);
  assert.equal(draft.items[0].description, 'Revisar API');
  assert.equal(draft.items[0].completed, false);
  assert.ok(checklistChanged(original, draft));
});

test('modifica descripción y estado localmente', () => {
  const original = addLocalItem(
    createLocalChecklist('card-1', 'Pruebas'),
    'Revisar API',
  );

  const draft = updateLocalItem(
    original,
    original.items[0].id,
    { description: 'Validar API', completed: true },
  );

  assert.equal(original.items[0].completed, false);
  assert.equal(draft.items[0].completed, true);
  assert.equal(draft.items[0].description, 'Validar API');
  assert.ok(checklistChanged(original, draft));
});

test('añadir y eliminar un item cancela el cambio', () => {
  const original = createLocalChecklist('card-1', 'Pruebas');
  const added = addLocalItem(original, 'Temporal');
  const draft = removeLocalItem(added, added.items[0].id);

  assert.equal(checklistChanged(original, draft), false);
});

test('detecta creación, eliminación y renombrado', () => {
  const original = createLocalChecklist('card-1', 'Pruebas');

  assert.ok(checklistChanged(null, original));
  assert.ok(checklistChanged(original, null));
  assert.ok(checklistChanged(original, {
    ...original,
    name: 'Nuevo nombre',
  }));

  assert.equal(checklistChanged(null, null), false);
  assert.equal(checklistChanged(original, original), false);
});
