import assert from 'node:assert/strict';
import test from 'node:test';
import {
  executeCardSave,
  type SaveOperation,
} from '../../src/app/features/kanban/rest/card-save';

test('guardado vacío no ejecuta operaciones', async () => {
  const result = await executeCardSave([], () => true);

  assert.equal(result.status, 'saved');
  assert.deepEqual(result.confirmed, []);
});

test('ejecuta operaciones en orden', async () => {
  const calls: string[] = [];

  const operations: SaveOperation[] = ['a', 'b', 'c'].map(id => ({
    id,
    label: id,
    execute: async () => {
      calls.push(id);
      return { saved: true };
    },
  }));

  const result = await executeCardSave(operations, () => true);

  assert.equal(result.status, 'saved');
  assert.deepEqual(calls, ['a', 'b', 'c']);
  assert.deepEqual(result.confirmed, ['a', 'b', 'c']);
});

test('conserva confirmados y detiene el guardado parcial', async () => {
  const result = await executeCardSave([
    {
      id: 'a',
      label: 'Titulo',
      execute: async () => ({ saved: true }),
    },
    {
      id: 'b',
      label: 'Selectores',
      execute: async () => ({ saved: false, review: true }),
    },
    {
      id: 'c',
      label: 'Comentario',
      execute: async () => {
        assert.fail('No debe ejecutarse');
      },
    },
  ], () => true);

  assert.equal(result.status, 'partial');
  assert.deepEqual(result.confirmed, ['a']);
  assert.deepEqual(result.pending, ['b', 'c']);
  assert.equal(result.review, true);
});

test('detiene operaciones cuando cambia el contexto', async () => {
  let active = true;

  const result = await executeCardSave([
    {
      id: 'a',
      label: 'Titulo',
      execute: async () => {
        active = false;
        return { saved: true };
      },
    },
    {
      id: 'b',
      label: 'Comentario',
      execute: async () => {
        assert.fail('Contexto invalidado');
      },
    },
  ], () => active);

  assert.equal(result.status, 'cancelled');
  assert.deepEqual(result.confirmed, ['a']);
  assert.deepEqual(result.pending, ['b']);
});

test('una excepción requiere revisión antes de reintentar', async () => {
  const result = await executeCardSave([
    {
      id: 'a',
      label: 'Comentario',
      execute: async () => {
        throw new Error('Network error');
      },
    },
  ], () => true);

  assert.equal(result.status, 'failed');
  assert.equal(result.review, true);
  assert.deepEqual(result.pending, ['a']);
});
