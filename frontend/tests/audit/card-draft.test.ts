import assert from 'node:assert/strict';
import test from 'node:test';
import { signal } from '@angular/core';
import { createCardDraft, draftChanges, selectorsChanged } from '../../src/app/features/kanban/rest/card-draft';
import { createCardFilters, emptyCriteria, filterCards, hasCriteria } from '../../src/app/features/kanban/card-search';
import { updateLocalItem } from '../../src/app/features/kanban/rest/checklist-draft';
import type { CardDetail, KanbanCard } from '../../src/app/features/kanban/rest/kanban.dto';
import { reapplySelectors } from '../../src/app/features/kanban/rest/selectors.dto';

const detail: CardDetail = {
  card: {
    id: 'card-a', listId: 'list-a', title: 'Café a tiempo', description: 'Texto   central',
    position: 0, archived: false, assigneeIds: ['a1', 'a2'], labelIds: ['l1', 'l2'],
    priority: 'Media', dueAt: '2027-03-10T00:00:00.000Z', createdAt: '2026-12-11T15:00:00.000Z',
    updatedAt: '2026-12-11T15:00:00.000Z', selectorsVersion: 'a'.repeat(64),
  },
  checklist: {
    id: 'checklist-a', cardId: 'card-a', name: 'Validación',
    items: [{ id: 'item-a', checklistId: 'checklist-a', description: 'Editar', completed: false }],
  },
  comments: [{
    id: 'comment-a', cardId: 'card-a', authorId: 'user-a', authorName: 'Autora',
    content: 'Comentario confirmado', createdAt: '2026-12-11T15:00:00.000Z',
  }],
};

test('el borrador copia los ítems y permite editar sin alterar el detalle del servidor', () => {
  const draft = createCardDraft(detail);
  assert.ok(draft.checklist);
  assert.notEqual(draft.checklist, detail.checklist);
  assert.notEqual(draft.checklist.items, detail.checklist?.items);
  assert.notEqual(draft.checklist.items[0], detail.checklist?.items[0]);
  const edited = updateLocalItem(draft.checklist, 'item-a', { completed: true });
  assert.equal(edited.items[0].completed, true);
  assert.equal(detail.checklist?.items[0].completed, false);
});

test('el borrador copia las colecciones de selectores y conserva revisión y fecha civil', () => {
  const draft = createCardDraft(detail);
  assert.equal(draft.revision, detail.card.selectorsVersion);
  assert.deepEqual(draft.selectors, {
    assigneeIds: ['a1', 'a2'], labelIds: ['l1', 'l2'], priority: 'Media', dueDate: '2027-03-10',
  });
  assert.notEqual(draft.selectors.assigneeIds, detail.card.assigneeIds);
  assert.notEqual(draft.selectors.labelIds, detail.card.labelIds);
});

test('el borrador recién hidratado nunca interpreta comentarios persistidos como pendientes', () => {
  const draft = createCardDraft(detail);
  assert.equal(detail.comments[0].content, 'Comentario confirmado');
  assert.deepEqual(draft.comments, []);
  assert.equal(draftChanges(draft, createCardDraft(detail)).comments, false);
});

test('el borrador representa opcionales nulos de tarjetas sin colaboración', () => {
  const card = { ...detail.card, priority: null, dueAt: null, description: null, assigneeIds: [], labelIds: [] };
  const draft = createCardDraft({ card, checklist: null, comments: [] });
  assert.equal(draft.details.description, null);
  assert.equal(draft.selectors.dueDate, null);
  assert.equal(draft.selectors.priority, null);
  assert.equal(draft.checklist, null);
});

test('el diferencial rechaza comparar borradores de tarjetas distintas', () => {
  const draft = createCardDraft(detail);
  assert.throws(() => draftChanges(draft, { ...draft, cardId: 'card-b' }), /tarjetas diferentes/);
});

test('cambiar ambos campos de texto produce un PATCH combinado con descripción nula explícita', () => {
  const draft = createCardDraft(detail);
  const details = { title: 'Siguiente', description: null };
  const change = draftChanges(draft, { ...draft, details });
  assert.deepEqual(change, { details, selectors: false, checklist: false, comments: false, dirty: true });
});

test('un comentario nuevo no introduce un PATCH de tarjeta ni un PUT de selectores', () => {
  const draft = createCardDraft(detail);
  const change = draftChanges(draft, { ...draft, comments: ['Second'] });
  assert.deepEqual(change, { details: {}, selectors: false, checklist: false, comments: true, dirty: true });
});

test('un cambio en el estado de un ítem se detecta sin cambiar los demás dominios', () => {
  const draft = createCardDraft(detail);
  const checklist = draft.checklist!;
  const change = draftChanges(draft, { ...draft, checklist: {
    ...checklist, items: [{ ...checklist.items[0], completed: true }],
  } });
  assert.deepEqual(change, { details: {}, selectors: false, checklist: true, comments: false, dirty: true });
});

const original = createCardDraft(detail).selectors;
for (const { name, patch, changed } of [
  { name: 'solo cambia el orden de dos responsables', patch: { assigneeIds: ['a2', 'a1'] }, changed: false },
  { name: 'se reemplaza un responsable sin cambiar el total', patch: { assigneeIds: ['a1', 'a3'] }, changed: true },
  { name: 'solo cambia el orden de dos etiquetas', patch: { labelIds: ['l2', 'l1'] }, changed: false },
  { name: 'se quitan todas las etiquetas', patch: { labelIds: [] }, changed: true },
  { name: 'se quita el vencimiento sin cambiar prioridad', patch: { dueDate: null }, changed: true },
  { name: 'se quita prioridad sin cambiar vencimiento', patch: { priority: null }, changed: true },
]) {
  test('diferencial de selectores cuando ' + name, () => {
    const draft = createCardDraft(detail);
    assert.equal(selectorsChanged(original, { ...original, ...patch }), changed);
    const change = draftChanges(draft, { ...draft, selectors: { ...original, ...patch } });
    assert.equal(change.selectors, changed);
    assert.equal(change.dirty, changed);
    assert.deepEqual(change.details, {});
  });
}

test('reaplicar responsables conserva inclusiones remotas y aplica solo altas y bajas locales', () => {
  const draft = { ...original, assigneeIds: ['a1', 'a3'] };
  const latest = { ...original, assigneeIds: ['a2', 'a4'] };
  assert.deepEqual(reapplySelectors(original, draft, latest).assigneeIds, ['a3', 'a4']);
});

test('reaplicar etiquetas evita resurrección de las retiradas remotamente', () => {
  const draft = { ...original, labelIds: ['l1', 'l2', 'l3'] };
  const latest = { ...original, labelIds: ['l2'] };
  assert.deepEqual(reapplySelectors(original, draft, latest).labelIds, ['l2', 'l3']);
});

test('reaplicar no restaura una fecha ni una prioridad que solo cambiaron en el servidor', () => {
  const latest = { ...original, dueDate: '2027-05-05', priority: null };
  const draft = { ...original, assigneeIds: ['a3'] };
  assert.equal(reapplySelectors(original, draft, latest).dueDate, latest.dueDate);
  assert.equal(reapplySelectors(original, draft, latest).priority, null);
});

test('reaplicar conserva una eliminación local de fecha si cambió el día remoto', () => {
  const updated = reapplySelectors(original, { ...original, dueDate: null }, { ...original, dueDate: '2027-05-05' });
  assert.equal(updated.dueDate, null);
  assert.equal(updated.priority, original.priority);
});

const today = '2027-03-10';
const cards: readonly KanbanCard[] = [
  { ...detail.card, id: 'sin-fecha', dueAt: null, labelIds: [], assigneeIds: [], priority: null },
  { ...detail.card, id: 'mañana', dueAt: '2027-03-11T00:00:00.000Z', labelIds: ['l2'], assigneeIds: ['a2'] },
  { ...detail.card, id: 'hoy', labelIds: ['l1'], assigneeIds: ['a2'] },
  { ...detail.card, id: 'ayer', dueAt: '2027-03-09T00:00:00.000Z', labelIds: ['l2'], assigneeIds: ['a1'] },
];

for (const [due, expected] of [['none', 'sin-fecha'], ['upcoming', 'mañana'], ['today', 'hoy'], ['overdue', 'ayer']]) {
  test('el filtro separa el vencimiento civil ' + due, () => {
    const shown = filterCards(cards, { ...emptyCriteria(), due: [due] }, today);
    assert.deepEqual(shown.map(({ id }) => id), [expected]);
  });
}

test('el filtro combina grupos con AND y valores de vencimiento con OR conservando el orden', () => {
  const shown = filterCards(cards, { ...emptyCriteria(), due: ['overdue', 'upcoming'], labels: ['l2'] }, today);
  assert.deepEqual(shown.map(({ id }) => id), ['mañana', 'ayer']);
  assert.equal(shown[0], cards[1]);
});

test('el filtro encuentra descripción con espacios colapsados aun cuando el título no coincide', () => {
  const alternate = { ...detail.card, id: 'diferente', description: null };
  const shown = filterCards([alternate, detail.card], { ...emptyCriteria(), query: ' TEXTO central ' }, today);
  assert.deepEqual(shown.map(({ id }) => id), [detail.card.id]);
});

test('una búsqueda compuesta solo de espacios no crea un ámbito de filtro activo', () => {
  assert.equal(hasCriteria({ ...emptyCriteria(), query: ' \t\n ' }), false);
});

test('al limpiar solo un grupo de filtros, se conserva el resto y reaparecen sus tarjetas', () => {
  const scope = signal({ boardId: 'board-a', people: [{ id: 'a2', name: 'Ana' }],
    labels: [{ id: 'l1', name: 'Revisión' }, { id: 'l2', name: 'QA' }] });
  const filters = createCardFilters(scope, signal(new Map([['list-a', cards]])));
  filters.toggle('assignees', 'a2');
  filters.toggle('labels', 'l1');
  assert.deepEqual(filters.shown().get('list-a')?.map(({ id }) => id), ['hoy']);
  filters.clear('labels');
  assert.deepEqual(filters.criteria().assignees, ['a2']);
  assert.deepEqual(filters.shown().get('list-a')?.map(({ id }) => id), ['mañana', 'hoy']);
});

test('la actualización del catálogo conserva filtros válidos y elimina solo los identificadores retirados', () => {
  const people = [{ id: 'a1', name: 'Ambrosia' }, { id: 'a2', name: 'Ana' }];
  const scope = signal({ boardId: 'board-a', people, labels: [] });
  const filters = createCardFilters(scope, signal(new Map([['list-a', cards]])));
  for (const { id } of people) filters.toggle('assignees', id);
  filters.setQuery('Café');
  scope.set({ ...scope(), people: [people[1]] });
  assert.deepEqual(filters.criteria().assignees, ['a2']);
  assert.equal(filters.criteria().query, 'Café');
  assert.deepEqual(filters.shown().get('list-a')?.map(({ id }) => id), ['mañana', 'hoy']);
});
