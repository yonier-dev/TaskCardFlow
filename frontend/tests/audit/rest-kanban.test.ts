import '@angular/compiler';
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { createCardDraft } from '../../src/app/features/kanban/rest/card-draft';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpRequest, HttpResponse } from '@angular/common/http';
import { computed, createEnvironmentInjector, signal } from '@angular/core';
import { firstValueFrom, Subject } from 'rxjs';
import { Session } from '../../src/app/core/auth/session';
import { API_BASE_URL } from '../../src/app/core/http/api-url';
import { authInterceptor } from '../../src/app/core/http/auth.interceptor';
import { type BoardContext, toBoardContext } from '../../src/app/features/boards/rest/board.dto';
import { BoardsState } from '../../src/app/features/boards/rest/boards-state';
import { createCardFilters } from '../../src/app/features/kanban/card-search';
import { cardChanges, type CardDto, listChanges, toDetail, toList } from '../../src/app/features/kanban/rest/kanban.dto';
import { CardsHttp, CollaborationHttp, LabelsHttp, ListsHttp } from '../../src/app/features/kanban/rest/kanban-http';
import { acceptsMove, CardMovement, dropAnchor } from '../../src/app/features/kanban/rest/card-movement';
import { SelectorEditor } from '../../src/app/features/kanban/rest/selector-editor';
import { selectorsFromCard } from '../../src/app/features/kanban/rest/selectors.dto';
import { KanbanState } from '../../src/app/features/kanban/rest/kanban-state';
import type { BoardRole } from '../../src/app/models/board';

const id = (n: number) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const [boardId, listId, cardId, memberId, userId] = [1, 2, 3, 4, 5].map(id);
const list = { id: listId, boardId, name: 'Lista', position: 0, archived: false, wipLimit: 1, category: null };
const date = '2026-12-09T00:00:00.000Z';
const card: CardDto = { id: cardId, listId, title: 'Tarjeta', description: 'Texto', createdAt: date, updatedAt: date,
  dueAt: null, position: 0, archived: false, priority: 'Alta', assigneeIds: [memberId], labelIds: [id(9)],
  selectorsVersion: 'a'.repeat(64) };
const details = {
  card,
  checklist: { id: id(11), cardId, name: 'Checklist', items: [{ id: id(12), checklistId: id(11), description: 'Ítem', completed: true }] },
  comments: [{ id: id(13), cardId, authorId: id(14), authorName: 'Autor que salió', content: 'Comentario', createdAt: date }],
};

function context(role: BoardRole, cards: CardDto[] = [], activeCount = cards.length): BoardContext {
  return toBoardContext({
    board: { id: boardId, creatorId: userId, name: 'Tablero', createdAt: date, archived: false, role },
    lists: [list], cards, people: [
      { id: memberId, userId, name: 'Persona' }, { id: id(8), userId: id(7), name: 'Otra persona' },
    ], labels: [{ id: id(9), boardId, name: 'Etiqueta', color: '#123456' }],
    wip: [{ listId, limit: 1, activeCount, available: Math.max(0, 1 - activeCount), full: activeCount >= 1 }],
  });
}

function setup(t: TestContext, role: BoardRole = 'ADMIN', cards: CardDto[] = []) {
  const calls: { request: HttpRequest<unknown>; reply: Subject<HttpResponse<unknown>> }[] = [];
  const board = signal<BoardContext | null>(context(role, cards));
  const refreshes: { boardId: string; generation: number }[] = [];
  const injector = createEnvironmentInjector([
    Session, ListsHttp, CardsHttp, LabelsHttp, CollaborationHttp, KanbanState,
    { provide: DOCUMENT, useValue: { baseURI: 'http://localhost:4200/', defaultView: new EventTarget() } },
    { provide: API_BASE_URL, useValue: 'http://localhost:3000/api/v1' },
    { provide: BoardsState, useValue: {
      context: () => ({ data: board() }),
      reconcileContents: async (boardId: string, generation: number) => { refreshes.push({ boardId, generation }); },
    } },
    { provide: HttpClient, useFactory: () => new HttpClient({
      handle: (request) => injector.runInContext(() => authInterceptor(request, (authorized) => {
        const reply = new Subject<HttpResponse<unknown>>();
        calls.push({ request: authorized, reply });
        return reply;
      })),
    }) },
  ], null);
  t.after(() => injector.destroy());
  const session = injector.get(Session);
  session.establish(session.beginLogin(), {
    token: 'fixture.jwt.kanban', expiresIn: 3600, user: { id: userId, name: 'Persona', email: 'a@example.test', photo: null },
  });
  const state = injector.get(KanbanState);
  const close = state.open(boardId, session.currentGeneration()!);
  function reply(n: number, body: unknown, status = 200) {
    calls[n].reply.next(new HttpResponse({ body, status }));
    calls[n].reply.complete();
  }
  function fail(n: number, status: number, code: string) {
    calls[n].reply.error(new HttpErrorResponse({ status, error: { code, message: 'Detalle interno' } }));
  }
  return { injector, session, state, close, calls, board, refreshes, reply, fail };
}

test('KANBAN-01 adapta categoría, WIP, UUID, fechas, checklist y autor histórico', () => {
  assert.equal(toList({ ...list, category: 'DONE' }).category, 'DONE');
  assert.equal(toList(list).category, null);
  const detail = toDetail(details);
  assert.equal(detail.card.assigneeIds[0], memberId);
  assert.equal(detail.card.createdAt, date);
  assert.equal(detail.card.selectorsVersion, card.selectorsVersion);
  assert.equal(detail.checklist?.items[0].completed, true);
  assert.equal(detail.comments[0].authorName, 'Autor que salió');
  assert.equal(toDetail({ ...details, checklist: null }).checklist, null);
  assert.deepEqual(cardChanges(card, { title: card.title, description: null }), { description: null });
  assert.deepEqual(listChanges(list, { name: list.name, wipLimit: null }), { wipLimit: null });
});

test('ST09 filtra EP-11 sin alterar orden, tarjetas completas ni WIP y reconcilia el ámbito', () => {
  const second = { ...card, id: id(6), title: 'Otra', description: 'CONFIRMAR  revisión',
    priority: 'Baja' as const, position: 1, assigneeIds: [], labelIds: [] };
  const snapshot = context('OBSERVADOR', [card, second]);
  const board = signal(snapshot);
  const filters = createCardFilters(
    computed(() => ({ boardId: board().board.id, people: board().people, labels: board().labels })),
    computed(() => new Map(board().lists.map(({ id, cards }) => [id, cards]))),
  );
  const ids = () => filters.shown().get(listId)?.map(({ id }) => id);
  filters.setQuery(' confirmar revisión ');
  assert.deepEqual(ids(), [second.id]);
  filters.toggle('priorities', 'Alta');
  assert.equal(filters.count(), 0);
  filters.toggle('priorities', 'Baja');
  assert.deepEqual(ids(), [second.id]);
  assert.equal(snapshot.lists[0].wip?.activeCount, 2);
  assert.equal(snapshot.lists[0].cards.length, 2);
  filters.reset();
  assert.deepEqual(ids(), [cardId, second.id]);

  filters.toggle('labels', id(9));
  filters.toggle('assignees', memberId);
  assert.deepEqual(ids(), [cardId]);
  board.set({ ...snapshot, people: [], labels: [] });
  assert.equal(filters.active(), false);
  filters.setQuery('otra');
  board.set({ ...snapshot, board: { ...snapshot.board, id: id(10) } });
  assert.equal(filters.active(), false);
  assert.deepEqual(ids(), [cardId, second.id]);
});

test('KANBAN-02 EP-16 a EP-19 usan rutas, permisos y DTO, incluidos WIP inválido y restauración', async (t) => {
  const f = setup(t);
  assert.equal((await f.state.createList({ name: 'Lista', wipLimit: 0 })).saved, false);
  assert.equal((await f.state.createList({ name: 'Lista', wipLimit: 1.5 })).saved, false);
  assert.equal((await f.state.createList({ name: 'Lista', wipLimit: 2_147_483_648 })).saved, false);
  assert.equal(f.calls.length, 0);
  const load = f.state.openArchived();
  assert.equal(f.state.openArchived(), load);
  assert.match(f.calls[0].request.url, /\/tableros\/.*\/listas\/archivadas$/);
  assert.equal(f.calls[0].request.headers.get('Authorization'), 'Bearer fixture.jwt.kanban');
  f.reply(0, []);
  await load;
  f.state.closeArchived();
  const create = f.state.createList({ name: 'Lista nueva', wipLimit: null });
  assert.equal(f.calls[1].request.method, 'POST');
  assert.deepEqual(f.calls[1].request.body, { name: 'Lista nueva', wipLimit: null });
  f.reply(1, list, 201);
  assert.equal((await create).saved, true);
  const edit = f.state.editList(list, { name: list.name, wipLimit: null });
  assert.equal(f.calls[2].request.method, 'PATCH');
  assert.deepEqual(f.calls[2].request.body, { wipLimit: null });
  f.reply(2, { ...list, wipLimit: null });
  await edit;
  const archive = f.state.archiveList(listId, true);
  assert.match(f.calls[3].request.url, new RegExp('/listas/' + listId + '/archivo$'));
  assert.deepEqual(f.calls[3].request.body, { archived: true });
  f.reply(3, { ...list, archived: true });
  await archive;
  const archived = f.state.openArchived();
  f.reply(4, [{ ...list, archived: true }]);
  await archived;
  const restore = f.state.archiveList(listId, false);
  assert.deepEqual(f.calls[5].request.body, { archived: false });
  f.reply(5, list);
  await new Promise<void>((resolve) => setImmediate(resolve));
  assert.equal(f.calls[6].request.method, 'GET');
  f.reply(6, []);
  assert.equal((await restore).saved, true);
  assert.equal(f.refreshes.length, 4);
});

test('KANBAN-03 EP-20, EP-22 y EP-23 conservan selectores, PATCH disperso y 204 sin cuerpo', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const read = f.state.openDetail(cardId);
  assert.equal(f.state.openDetail(cardId), read);
  assert.match(f.calls[0].request.url, new RegExp('/tarjetas/' + cardId + '$'));
  f.reply(0, details);
  await read;
  assert.equal(f.state.detail().data?.card.priority, 'Alta');
  const edit = f.state.editCard(cardId, card, { title: card.title, description: null });
  assert.equal(f.calls[1].request.method, 'PATCH');
  assert.deepEqual(f.calls[1].request.body, { description: null });
  f.reply(1, { ...card, description: null });
  await edit;
  const removal = f.state.removeCard(cardId);
  assert.equal(f.calls[2].request.method, 'DELETE');
  assert.equal(f.calls[2].request.body, null);
  assert.equal(f.calls[2].request.responseType, 'text');
  f.board.set(context('ADMIN', []));
  f.reply(2, null, 204);
  assert.equal((await removal).saved, true);
  assert.deepEqual(f.state.context()?.lists[0].cards, []);
  assert.equal(f.state.context()?.lists[0].wip?.available, 1);
});

test('KANBAN-04 EP-21 se bloquea según EP-11 aunque las tarjetas visibles difieran y reconcilia WIP_FULL', async (t) => {
  const f = setup(t, 'MIEMBRO');
  f.board.set(context('MIEMBRO', [], 1));
  const fields = { title: 'Nueva', description: null };
  assert.match((await f.state.createCard(listId, fields)).error!, /Límite alcanzado/);
  assert.equal(f.calls.length, 0);
  f.board.set(context('MIEMBRO'));
  const create = f.state.createCard(listId, fields);
  assert.equal(f.calls[0].request.method, 'POST');
  assert.match(f.calls[0].request.url, new RegExp('/listas/' + listId + '/tarjetas$'));
  assert.deepEqual(f.calls[0].request.body, fields);
  assert.equal((await f.state.createCard(listId, fields)).saved, false);
  f.fail(0, 409, 'WIP_FULL');
  assert.match((await create).error!, /Límite alcanzado/);
  assert.equal(f.calls.length, 1);
  assert.equal(f.refreshes.length, 1);
  assert.deepEqual(f.state.context()?.lists[0].cards, []);
  const success = f.state.createCard(listId, fields);
  f.board.set(context('MIEMBRO', [card]));
  f.reply(1, card, 201);
  assert.equal((await success).saved, true);
  assert.equal(f.state.context()?.lists[0].wip?.available, 0);
});

test('KANBAN-05 roles: MIEMBRO lee archivos y edita texto; OBSERVADOR solo detalle', async (t) => {
  const f = setup(t, 'OBSERVADOR', [card]);
  await f.state.openArchived();
  await f.state.createList(list);
  await f.state.editList(list, { name: 'Otro', wipLimit: 1 });
  await f.state.archiveList(listId, true);
  await f.state.removeCard(cardId);
  await f.state.editCard(cardId, card, { title: 'Otro', description: null });
  await f.state.createCard(listId, card);
  assert.equal(f.calls.length, 0);
  const read = f.state.openDetail(cardId);
  f.reply(0, details);
  await read;
  f.board.set(context('MIEMBRO', [card]));
  const archived = f.state.openArchived();
  f.reply(1, []);
  await archived;
  await f.state.removeCard(cardId);
  await f.state.archiveList(listId, true);
  assert.equal(f.calls.length, 2);
  const edited = f.state.editCard(cardId, card, { title: 'Nuevo título', description: card.description });
  assert.deepEqual(f.calls[2].request.body, { title: 'Nuevo título' });
  f.reply(2, { ...card, title: 'Nuevo título' });
  await new Promise<void>((resolve) => setImmediate(resolve));
  f.reply(3, []);
  assert.equal((await edited).saved, true);
});

test('KANBAN-06 respuestas tardías no reemplazan detalles al cambiar tarjeta, tablero o sesión', async (t) => {
  const next = { ...card, id: id(22) };
  const f = setup(t, 'ADMIN', [card, next]);
  const read1 = f.state.openDetail(cardId);
  const read2 = f.state.openDetail(next.id);
  f.reply(0, details);
  f.reply(1, { ...details, card: next });
  await Promise.all([read1, read2]);
  assert.equal(f.state.detail().data?.card.id, next.id);
  const read3 = f.state.openDetail(cardId);
  f.close();
  f.reply(2, details);
  await read3;
  assert.equal(f.state.detail().data, null);
  f.state.open(boardId, f.session.currentGeneration()!);
  const old = f.state.openArchived();
  const generation = f.session.currentGeneration();
  f.session.clear();
  f.reply(3, [list]);
  await old;
  assert.equal(f.state.archived().data, null);
  assert.equal(f.state.detail().data, null);
  assert.notEqual(f.session.currentGeneration(), generation);
});

test('KANBAN-07 errores de acceso y escritura incierta revalidan sin reintentar ni cerrar la sesión', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const remove = f.state.removeCard(cardId);
  f.fail(0, 0, 'NETWORK');
  assert.match((await remove).error!, /No se pudo confirmar/);
  assert.equal(f.calls.length, 1);
  const denied = f.state.editCard(cardId, card, { title: 'Otro', description: null });
  f.fail(1, 403, 'FORBIDDEN');
  assert.match((await denied).error!, /rol ya no permite/);
  assert.ok(f.session.user());
  assert.equal(f.refreshes.length, 2);
  const read = f.state.openDetail(cardId);
  f.fail(2, 404, 'NOT_FOUND');
  await read;
  assert.match(f.state.detail().error, /no está disponible/);
  assert.equal(f.refreshes.length, 3);
});

test('KANBAN-08 los adaptadores HTTP rechazan un éxito de retiro distinto de 204', async (t) => {
  const f = setup(t);
  const call = firstValueFrom(f.injector.get(CardsHttp).remove(cardId));
  const rejected = assert.rejects(call, /Estado HTTP inesperado/);
  f.reply(0, null, 200);
  await rejected;
});

test('ST06 412 conserva el borrador y requiere confirmar la reaplicación sobre la revisión actual', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;
  const editor = f.injector.runInContext(() => new SelectorEditor());
  editor.start();
  editor.toggle('assigneeIds', id(8), true);
  editor.toggle('labelIds', id(9), false);
  const draft = editor.draft();
  const saving = editor.save();
  await editor.save();
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[1].request.method, 'PUT');
  assert.match(f.calls[1].request.url, /\/tarjetas\/.*\/selectores$/);
  assert.equal(f.calls[1].request.headers.get('If-Match'), '"' + card.selectorsVersion + '"');
  assert.deepEqual(f.calls[1].request.body, { assigneeIds: [memberId, id(8)], labelIds: [], dueDate: null, priority: 'Alta' });
  f.fail(1, 412, 'STALE_EDIT');
  const latest = { ...card, priority: 'Media' as const, dueAt: date, selectorsVersion: 'b'.repeat(64) };
  await new Promise<void>((resolve) => setImmediate(resolve));
  f.reply(2, { ...details, card: latest });
  await saving;
  assert.equal(editor.draft(), draft);
  assert.equal(editor.review(), true);
  await editor.save();
  editor.prepareReapply();
  assert.equal(f.calls.length, 3);
  assert.deepEqual(editor.draft()?.value, { assigneeIds: [memberId, id(8)], labelIds: [], dueDate: '2026-12-09', priority: 'Media' });

  editor.priority('');
  editor.patch({ dueDate: null });
  const reapplied = editor.save();
  assert.equal(f.calls[3].request.headers.get('If-Match'), '"' + latest.selectorsVersion + '"');
  assert.deepEqual(f.calls[3].request.body, { assigneeIds: [memberId, id(8)], labelIds: [], dueDate: null, priority: null });
  const confirmed = { ...latest, dueAt: null, priority: null, labelIds: [], assigneeIds: [memberId, id(8)] };
  f.reply(3, confirmed);
  await new Promise<void>((resolve) => setImmediate(resolve));
  f.reply(4, { ...details, card: confirmed });
  await reapplied;
  assert.equal(editor.draft(), null);
  assert.deepEqual(f.state.detail().data?.card, confirmed);
});

test('ST06 catálogo usa POST, PATCH disperso y DELETE 204, y bloquea roles de lectura', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const original = f.state.context()!.labels[0];
  const create = f.state.saveLabel({ name: '  Segunda ', color: '#aabbcc' });
  assert.match(f.calls[0].request.url, /\/tableros\/.*\/etiquetas$/);
  assert.equal(f.calls[0].request.method, 'POST');
  assert.deepEqual(f.calls[0].request.body, { name: 'Segunda', color: '#AABBCC' });
  f.reply(0, original, 201);
  assert.equal((await create).saved, true);

  const edit = f.state.saveLabel({ name: original.name, color: '#112233' }, original);
  assert.equal(f.calls[1].request.method, 'PATCH');
  assert.deepEqual(f.calls[1].request.body, { color: '#112233' });
  f.reply(1, { ...original, color: '#112233' });
  assert.equal((await edit).saved, true);

  const remove = f.state.removeLabel(original.id);
  assert.equal(f.calls[2].request.method, 'DELETE');
  assert.equal(f.calls[2].request.responseType, 'text');
  f.reply(2, null, 204);
  assert.equal((await remove).saved, true);
  assert.equal(f.refreshes.length, 3);

  for (const role of ['MIEMBRO', 'OBSERVADOR'] as const) {
    f.board.set(context(role, [card]));
    assert.equal((await f.state.saveLabel(original)).saved, false);
    assert.equal((await f.state.removeLabel(original.id)).saved, false);
    assert.equal((await f.state.replaceSelectors(cardId, card.selectorsVersion, selectorsFromCard(card))).saved, false);
  }
  assert.equal(f.calls.length, 3);
});

test('ST06 maneja 428, y una escritura tardía al salir no recarga el tablero anterior', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const detail = f.state.openDetail(cardId);
  f.reply(0, details);
  await detail;
  const change = f.state.replaceSelectors(cardId, card.selectorsVersion, selectorsFromCard(card));
  f.fail(1, 428, 'PRECONDITION_REQUIRED');
  await new Promise<void>((resolve) => setImmediate(resolve));
  f.reply(2, details);
  assert.equal((await change).review, true);
  assert.match((await change).error!, /revisión vigente/);

  const remove = f.state.removeLabel(id(9));
  f.close();
  f.reply(3, null, 204);
  assert.equal((await remove).saved, false);
  assert.equal(f.refreshes.length, 1);
  assert.equal(f.state.detail().data, null);
});

test('ST06 los controles visibles toman los valores confirmados y la primera edición fija la revisión', async (t) => {
  const saved = { ...card, dueAt: date };
  const f = setup(t, 'ADMIN', [saved]);
  const detail = f.state.openDetail(cardId);
  f.reply(0, { ...details, card: saved });
  await detail;
  const editor = f.injector.runInContext(() => new SelectorEditor());

  assert.equal(editor.draft(), null);
  assert.deepEqual(editor.values(), {
    assigneeIds: [memberId], labelIds: [id(9)], priority: 'Alta', dueDate: '2026-12-09',
  });
  editor.toggle('assigneeIds', id(8), true);
  assert.equal(editor.draft()?.revision, saved.selectorsVersion);
  assert.deepEqual(editor.values()?.assigneeIds, [memberId, id(8)]);
  assert.deepEqual(editor.values()?.labelIds, [id(9)]);
  editor.clear();
  assert.deepEqual(editor.values(), { assigneeIds: [], labelIds: [], dueDate: null, priority: null });
  assert.equal(f.calls.length, 1);
  editor.cancel();
  assert.equal(editor.values()?.priority, 'Alta');
  assert.equal(editor.values()?.dueDate, '2026-12-09');
});

test('ST07 EP29-EP36: métodos, rutas, cuerpos y autenticación', async (t) => {
  const f = setup(t);
  const api = f.injector.get(CollaborationHttp);
  const cid = id(11);
  const iid = id(12);

  const operations = [
    [api.createChecklist(cardId, 'Nuevo'), 'POST',
      `/tarjetas/${cardId}/checklist`, { name: 'Nuevo' }, 201],
    [api.renameChecklist(cid, 'Editado'), 'PATCH',
      `/checklists/${cid}`, { name: 'Editado' }, 200],
    [api.removeChecklist(cid), 'DELETE',
      `/checklists/${cid}`, null, 204],
    [api.createItem(cid, 'Tarea'), 'POST',
      `/checklists/${cid}/items`, { description: 'Tarea' }, 201],
    [api.editItem(iid, 'Editada'), 'PATCH',
      `/items/${iid}`, { description: 'Editada' }, 200],
    [api.setItemCompleted(iid, false), 'PATCH',
      `/items/${iid}/estado`, { completed: false }, 200],
    [api.removeItem(iid), 'DELETE',
      `/items/${iid}`, null, 204],
    [api.createComment(cardId, 'Hola'), 'POST',
      `/tarjetas/${cardId}/comentarios`, { content: 'Hola' }, 201],
  ] as const;

  for (const [index, operation] of operations.entries()) {
    const [request$, method, path, body, status] = operation;
    const result = firstValueFrom(request$);
    const request = f.calls[index].request;

    assert.equal(request.method, method);
    assert.equal(request.url, 'http://localhost:3000/api/v1' + path);
    assert.deepEqual(request.body, body);
    assert.equal(request.headers.get('Authorization'), 'Bearer fixture.jwt.kanban');

    f.reply(index, status === 204 ? null : {}, status);
    await result;
  }

  assert.equal(f.calls.length, 8);
});

test('ST07 OBSERVADOR no puede escribir', async (t) => {
  const f = setup(t, 'OBSERVADOR', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const results = await Promise.all([
    f.state.createChecklist(cardId, 'Nuevo'),
    f.state.renameChecklist(cardId, id(11), 'Nuevo'),
    f.state.removeChecklist(cardId, id(11)),
    f.state.createItem(cardId, id(11), 'Nuevo'),
    f.state.editItem(cardId, id(12), 'Nuevo'),
    f.state.setItemCompleted(cardId, id(12), false),
    f.state.removeItem(cardId, id(12)),
    f.state.createComment(cardId, 'Comentario'),
  ]);

  assert.ok(results.every(result => !result.saved));
  assert.equal(f.calls.length, 1);
});

test('ST07 MIEMBRO no modifica estructura del checklist', async (t) => {
  const f = setup(t, 'MIEMBRO', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const results = await Promise.all([
    f.state.createChecklist(cardId, 'Nuevo'),
    f.state.renameChecklist(cardId, id(11), 'Nuevo'),
    f.state.removeChecklist(cardId, id(11)),
    f.state.createItem(cardId, id(11), 'Nuevo'),
    f.state.editItem(cardId, id(12), 'Nuevo'),
    f.state.removeItem(cardId, id(12)),
  ]);

  assert.ok(results.every(result => !result.saved));
  assert.equal(f.calls.length, 1);
});

test('ST07 MIEMBRO marca ítems y publica comentarios', async (t) => {
  const f = setup(t, 'MIEMBRO', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const toggle = f.state.setItemCompleted(cardId, id(12), false);

  assert.equal(f.calls[1].request.method, 'PATCH');
  assert.deepEqual(f.calls[1].request.body, { completed: false });

  const updated = {
    ...details,
    checklist: {
      ...details.checklist,
      items: [{ ...details.checklist.items[0], completed: false }],
    },
  };

  f.reply(1, updated.checklist.items[0]);
  await new Promise<void>(resolve => setImmediate(resolve));
  f.reply(2, updated);

  assert.equal((await toggle).saved, true);
  assert.equal(f.state.detail().data?.checklist?.items[0].completed, false);

  const publish = f.state.createComment(cardId, '  Comentario nuevo  ');

  assert.equal(f.calls[3].request.method, 'POST');
  assert.deepEqual(f.calls[3].request.body, {
    content: 'Comentario nuevo',
  });

  const comment = {
    ...details.comments[0],
    id: id(15),
    content: 'Comentario nuevo',
  };

  f.reply(3, comment, 201);
  await new Promise<void>(resolve => setImmediate(resolve));

  f.reply(4, {
    ...updated,
    comments: [...updated.comments, comment],
  });

  assert.equal((await publish).saved, true);
  assert.equal(f.state.detail().data?.comments.length, 2);
  assert.equal(f.refreshes.length, 2);
});

test('ST07 bloquea datos inválidos y recursos ajenos', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const results = await Promise.all([
    f.state.renameChecklist(cardId, id(11), ' '),
    f.state.renameChecklist(cardId, id(11), 'a'.repeat(121)),
    f.state.createItem(cardId, id(11), ' '),
    f.state.editItem(cardId, id(12), ''),
    f.state.createComment(cardId, ' '),
    f.state.createComment(cardId, 'Texto\u0000'),
    f.state.createComment(cardId, '\uD800'),
    f.state.createComment(id(99), 'Comentario'),
    f.state.removeChecklist(cardId, id(99)),
    f.state.removeItem(cardId, id(99)),
  ]);

  assert.ok(results.every(result => !result.saved));
  assert.equal(f.calls.length, 1);
});

test('ST07 escritura incierta reconcilia sin reintentar', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const publish = f.state.createComment(cardId, 'Comentario');

  assert.equal(
    (await f.state.createComment(cardId, 'Duplicado')).saved,
    false
  );

  assert.equal(f.calls.length, 2);

  f.fail(1, 0, 'NETWORK');

  await new Promise<void>(resolve => setImmediate(resolve));

  assert.equal(f.calls[2].request.method, 'GET');
  f.reply(2, details);

  const result = await publish;

  assert.equal(result.saved, false);
  assert.equal(result.review, true);
  assert.equal(f.refreshes.length, 1);
  assert.equal(f.calls.length, 3);
  assert.equal(
    f.calls.filter(call => call.request.method === 'POST').length,
    1
  );
});

test('ST07 respuesta tardía no recupera un tablero cerrado', async (t) => {
  const f = setup(t, 'ADMIN', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const publish = f.state.createComment(cardId, 'Comentario');

  f.close();
  f.reply(1, details.comments[0], 201);

  assert.equal((await publish).saved, false);
  assert.equal(f.state.detail().data, null);
  assert.equal(f.refreshes.length, 0);
  assert.equal(f.calls.length, 2);
});

test('ST07 DELETE rechaza respuestas distintas de 204', async (t) => {
  const f = setup(t);
  const api = f.injector.get(CollaborationHttp);

  for (const [index, request] of [
    api.removeChecklist(id(11)),
    api.removeItem(id(12)),
  ].entries()) {
    const result = firstValueFrom(request);
    const rejected = assert.rejects(result);

    f.reply(index, null, 200);
    await rejected;
  }
});

test('ST07 conserva el borrador de comentario ante un error de red', async (t) => {
  const { CommentsEditor } = await import(
    '../../src/app/features/kanban/rest/comments-editor'
  );

  const f = setup(t, 'ADMIN', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const editor = f.injector.runInContext(() => new CommentsEditor());
  editor.content.set('Mi comentario pendiente');

  const publish = editor.publish();

  f.fail(1, 0, 'NETWORK');
  await new Promise<void>(resolve => setImmediate(resolve));
  f.reply(2, details);

  await publish;

  assert.equal(editor.content(), 'Mi comentario pendiente');
  assert.ok(editor.error());
  assert.equal(editor.notice(), '');
  assert.equal(f.calls.length, 3);
});

test('ST07 limpia el borrador únicamente después de publicar correctamente', async (t) => {
  const { CommentsEditor } = await import(
    '../../src/app/features/kanban/rest/comments-editor'
  );

  const f = setup(t, 'ADMIN', [card]);
  const load = f.state.openDetail(cardId);
  f.reply(0, details);
  await load;

  const editor = f.injector.runInContext(() => new CommentsEditor());
  editor.content.set('Comentario confirmado');

  const publish = editor.publish();

  const comment = {
    ...details.comments[0],
    id: id(15),
    content: 'Comentario confirmado',
  };

  f.reply(1, comment, 201);
  await new Promise<void>(resolve => setImmediate(resolve));

  f.reply(2, {
    ...details,
    comments: [...details.comments, comment],
  });

  await publish;

  assert.equal(editor.content(), '');
  assert.equal(editor.error(), '');
  assert.ok(editor.notice());
  assert.equal(editor.comments().length, 2);
});

test('ST04 actualiza comentarios propios en caché y respeta el autor de la siguiente respuesta EP-20', async (t) => {
  const c = setup(t, 'ADMIN', [card]);
  const own = { ...details.comments[0], authorId: userId, authorName: 'Persona' };
  const open = c.state.openDetail(cardId);
  c.reply(0, { ...details, comments: [own, details.comments[0]] });
  await open;

  c.session.updateUser(c.session.currentGeneration()!, { ...c.session.user()!, name: 'Edición local' });
  assert.equal(c.state.detail().data?.comments[0]?.authorName, 'Edición local');
  assert.equal(c.state.detail().data?.comments[1]?.authorName, details.comments[0].authorName);

  const refresh = c.state.openDetail(cardId);
  c.reply(1, { ...details, comments: [{ ...own, authorName: 'Nombre más reciente' }] });
  await refresh;
  assert.equal(c.state.detail().data?.comments[0]?.authorName, 'Nombre más reciente');
});

const destinationId = id(21);
const secondCard = { ...card, id: id(22), position: 1 };
const thirdCard = { ...card, id: id(23), position: 2 };

function movementContext(cards = [card, secondCard, thirdCard]) {
  const initial = context('ADMIN', cards);
  return { ...initial, lists: [...initial.lists, {
    ...initial.lists[0], id: destinationId, name: 'Destino', wipLimit: null, cards: [],
    wip: { listId: destinationId, limit: null, full: false, available: null, activeCount: 0 },
  }] };
}

test('ST05 EP-24 envía PATCH protegido y adapta las listas, incluidos origen vacío y orden confirmado', async (t) => {
  const f = setup(t);
  const input = { sourceId: listId, destinationId, beforeId: null };
  const moved = { ...card, listId: destinationId };
  const [source, destination] = movementContext().lists;
  const response = firstValueFrom(f.injector.get(CardsHttp).move(cardId, input));
  assert.equal(f.calls[0].request.method, 'PATCH');
  assert.equal(f.calls[0].request.url, 'http://localhost:3000/api/v1/tarjetas/' + cardId + '/mover');
  assert.deepEqual(f.calls[0].request.body, input);
  assert.equal(f.calls[0].request.headers.get('Authorization'), 'Bearer fixture.jwt.kanban');
  f.reply(0, { lists: [
    { listId, cards: [], wip: { ...source.wip, activeCount: 0 } },
    { listId: destinationId, cards: [moved], wip: { ...destination.wip, activeCount: 1 } },
  ] });
  const result = await response;
  assert.deepEqual(result.lists.map((row) => row.cards.map(({ id }) => id)), [[], [cardId]]);
  assert.equal(result.lists[1].wip.activeCount, 1);
  assert.deepEqual(result.lists[1].cards[0], moved);
  assert.notEqual(result.lists[1].cards[0].labelIds, moved.labelIds);
});

test('ST05 reordena en lista llena, evita no-ops y serializa movimientos', async (t) => {
  const f = setup(t);
  f.board.set(movementContext());
  const move = (beforeId: string | null) => f.state.moveCard(cardId, { sourceId: listId, destinationId: listId, beforeId });
  assert.equal((await move(cardId)).saved, true);
  assert.equal((await move(secondCard.id)).saved, true);
  assert.equal(f.calls.length, 0);
  const pending = move(null);
  assert.equal(f.state.saving(), true);
  assert.equal((await move(thirdCard.id)).saved, false);
  assert.equal(f.calls.length, 1);
  const { wip } = f.board()!.lists[0];
  f.reply(0, { lists: [{ listId, cards: [secondCard, thirdCard, card], wip }] });
  assert.equal((await pending).saved, true);
  assert.equal(f.state.saving(), false);
  assert.equal(f.refreshes.length, 1);
});

test('ST05 admite salir de sobrecupo y rechaza entradas llenas, anclas archivadas y roles sin permiso', async (t) => {
  const f = setup(t);
  const base = movementContext();
  const [source, destination] = base.lists;
  const input = { sourceId: listId, destinationId, beforeId: null };
  for (const role of ['MIEMBRO', 'OBSERVADOR'] as const) {
    f.board.set({ ...base, board: { ...base.board, role } });
    assert.equal((await f.state.moveCard(cardId, input)).saved, false);
  }
  f.board.set({ ...base, board: { ...base.board, archived: true } });
  assert.equal((await f.state.moveCard(cardId, input)).saved, false);
  f.board.set({ ...base, lists: [source, { ...destination, archived: true }] });
  assert.equal((await f.state.moveCard(cardId, input)).saved, false);
  f.board.set({ ...base, lists: [source, { ...destination, wip: { ...destination.wip!, full: true } }] });
  assert.match((await f.state.moveCard(cardId, input)).error!, /Límite/);
  f.board.set(movementContext([card, { ...secondCard, archived: true }]));
  assert.equal((await f.state.moveCard(cardId, { ...input, destinationId: listId, beforeId: secondCard.id })).saved, false);
  assert.equal((await f.state.moveCard(secondCard.id, input)).saved, false);
  assert.equal((await f.state.moveCard(id(99), input)).saved, false);
  assert.equal(f.calls.length, 0);
  f.board.set(base);
  const pending = f.state.moveCard(cardId, input);
  assert.equal(f.calls.length, 1);
  f.reply(0, { lists: [{ listId, cards: [secondCard, thirdCard], wip: source.wip },
    { listId: destinationId, cards: [{ ...card, listId: destinationId }], wip: destination.wip }] });
  assert.equal((await pending).saved, true);
});

for (const [status, code, message] of [
  [409, 'STALE_SOURCE', /cambió de lista/], [409, 'STALE_ANCHOR', /posición cambió/],
  [409, 'WIP_FULL', /Límite/], [409, 'ARCHIVED', /archivado/], [409, 'POSITION_LIMIT', /límite de posiciones/],
  [404, 'NOT_FOUND', /no está disponible/], [403, 'FORBIDDEN', /rol/],
  [0, '', /No se pudo confirmar/], [503, 'UNAVAILABLE', /No se pudo confirmar/],
] as const) {
  test('ST05 reconcilia sin reintentar tras ' + (code || 'error de red'), async (t) => {
    const f = setup(t);
    f.board.set(movementContext());
    const pending = f.state.moveCard(cardId, { sourceId: listId, destinationId, beforeId: null });
    f.fail(0, status, code);
    const result = await pending;
    assert.equal(result.saved, false);
    assert.match(result.error!, message);
    assert.equal(f.refreshes.length, 1);
    assert.equal(f.calls.length, 1);
    if (status === 0 || status >= 500 || status === 409) assert.equal(result.review, true);
  });
}

for (const change of ['tablero', 'sesión'] as const) {
  test('ST05 ignora confirmación tardía al cambiar de ' + change, async (t) => {
    const f = setup(t);
    f.board.set(movementContext());
    const pending = f.state.moveCard(cardId, { sourceId: listId, destinationId, beforeId: null });
    if (change === 'tablero') {
      f.close();
      f.state.open(id(25), f.session.currentGeneration()!);
    } else {
      f.session.invalidate(f.session.currentGeneration()!);
    }
    f.reply(0, { lists: [] });
    assert.equal((await pending).saved, false);
    assert.equal(f.refreshes.length, 0);
  });
}

test('ST05 anclas de arrastre omiten archivadas y distinguen inicio, medio, final y lista vacía', () => {
  const cards = [card, { ...secondCard, archived: true }, thirdCard];
  assert.equal(dropAnchor(cards, cardId, true), cardId);
  assert.equal(dropAnchor(cards, cardId, false), thirdCard.id);
  assert.equal(dropAnchor(cards, thirdCard.id, false), null);
  assert.equal(dropAnchor([], '', true), null);
  const [source, dest] = movementContext().lists;
  assert.equal(acceptsMove(source, source.id), true);
  assert.equal(acceptsMove(source, dest.id), false);
  assert.equal(acceptsMove(dest, source.id), true);
});

test('ST05 cancelar limpia el estado visual y diálogo y arrastre comparten el comando', async (t) => {
  const f = setup(t);
  const base = movementContext();
  f.board.set(base);
  const ui = f.injector.runInContext(() => new CardMovement());
  ui.moving.set(card);
  ui.dismiss();
  await ui.confirm();
  ui.dragging.set(card);
  ui.target.set({ listId: destinationId, beforeId: null });
  ui.endDrag();
  assert.equal(ui.dragging(), null);
  assert.equal(ui.target(), null);
  assert.equal(f.calls.length, 0);

  ui.moving.set(card);
  ui.selectList(destinationId);
  const confirm = ui.confirm();
  assert.equal(ui.kanban.saving(), true);
  f.fail(0, 409, 'STALE_SOURCE');
  await confirm;
  assert.equal(ui.review(), true);
  await ui.confirm();
  assert.equal(f.calls.length, 1);

  ui.dragging.set(card);
  const saved = ui.drop({ target: null, preventDefault() {} } as DragEvent, base.lists[1]);
  assert.equal(ui.dragging(), null);
  assert.deepEqual(f.calls[1].request.body, f.calls[0].request.body);
  f.fail(1, 409, 'STALE_SOURCE');
  await saved;
  assert.match(ui.notice(), /cambió de lista/);
});

test('ST05 una sesión revocada invalida el ámbito y evita releer o reenviar el movimiento', async (t) => {
  const f = setup(t);
  f.board.set(movementContext());
  const pending = f.state.moveCard(cardId, { sourceId: listId, destinationId, beforeId: null });
  f.fail(0, 401, 'INVALID_SESSION');
  assert.equal((await pending).saved, false);
  assert.equal(f.session.user(), null);
  assert.equal(f.refreshes.length, 0);
  assert.equal(f.calls.length, 1);
});

async function loadedEditor(t: TestContext, role: BoardRole = 'ADMIN') {
  const f = setup(t, role, [card, secondCard]);
  const read = f.state.openDetail(cardId);
  f.reply(0, details);
  await read;
  return { ...f, original: createCardDraft(f.state.detail().data!) };
}

const nextTask = () => new Promise<void>((resolve) => setImmediate(resolve));

test('editor global: una edición revertida no escribe ni recarga la tarjeta', async (t) => {
  const f = await loadedEditor(t);
  const edit = { ...f.original, details: { title: 'Otro', description: null } };
  assert.deepEqual(await f.state.saveCardDraft(f.original, { ...edit, details: f.original.details }),
    { status: 'saved', confirmed: [], pending: [] });
  assert.equal(f.calls.length, 1);
  assert.deepEqual(f.refreshes, []);
});

test('editor global: ejecuta texto, selectores y comentario en orden y conserva la revisión canónica', async (t) => {
  const f = await loadedEditor(t);
  const changes = {
    ...f.original,
    details: { title: 'Nuevo', description: null },
    selectors: { ...f.original.selectors, priority: 'Baja' as const, dueDate: '2027-01-01' },
    comments: ['  Colaboración  '],
  };
  const save = f.state.saveCardDraft(f.original, changes);
  assert.deepEqual(f.calls[1].request.body, changes.details);
  f.reply(1, { ...card, ...changes.details });
  await nextTask();
  assert.equal(f.calls[2].request.method, 'PUT');
  assert.equal(f.calls[2].request.headers.get('If-Match'), '"' + f.original.revision + '"');
  assert.deepEqual(f.calls[2].request.body, changes.selectors);
  const updated = { ...card, ...changes.details, priority: 'Baja' as const,
    dueAt: '2027-01-01T00:00:00.000Z', selectorsVersion: 'd'.repeat(64) };
  f.reply(2, updated);
  await nextTask();
  assert.match(f.calls[3].request.url, /\/comentarios$/);
  assert.deepEqual(f.calls[3].request.body, { content: 'Colaboración' });
  const newComment = { ...details.comments[0], id: id(70), content: 'Colaboración' };
  f.reply(3, newComment, 201);
  await nextTask();
  f.reply(4, { ...details, card: updated, comments: [...details.comments, newComment] });
  assert.deepEqual(await save, { status: 'saved', confirmed: ['details', 'selectors', 'comment:0'], pending: [] });
  assert.equal(f.state.detail().data?.card.selectorsVersion, updated.selectorsVersion);
  assert.equal(f.refreshes.length, 1);
});

test('editor global: bloquea un segundo guardado y mantiene ocupado hasta confirmar la relectura', async (t) => {
  const f = await loadedEditor(t);
  const changes = { ...f.original, comments: ['Un comentario'] };
  const first = f.state.saveCardDraft(f.original, changes);
  assert.equal(f.state.saving(), true);
  assert.equal((await f.state.saveCardDraft(f.original, changes)).status, 'failed');
  assert.equal(f.calls.length, 2);
  f.reply(1, { ...details.comments[0], content: changes.comments[0] }, 201);
  await nextTask();
  assert.equal(f.state.saving(), true);
  f.reply(2, details);
  assert.equal((await first).status, 'saved');
  assert.equal(f.state.saving(), false);
});

for (const { name, code, status, review } of [
  { name: 'validación', code: 'VALIDATION_ERROR', status: 400, review: false },
  { name: 'permiso cambiado', code: 'FORBIDDEN', status: 403, review: true },
  { name: 'recurso retirado', code: 'NOT_FOUND', status: 404, review: true },
  { name: 'recurso archivado', code: 'ARCHIVED', status: 409, review: true },
  { name: 'conexión perdida', code: '', status: 0, review: true },
  { name: 'error de infraestructura', code: 'SERVICE_UNAVAILABLE', status: 503, review: true },
]) {
  test('editor global: detiene dependencias y reconcilia ante ' + name, async (t) => {
    const f = await loadedEditor(t);
    const changed = { ...f.original, details: { ...f.original.details, title: 'Nuevo' }, comments: ['Pendiente'] };
    const save = f.state.saveCardDraft(f.original, changed);
    f.fail(1, status, code);
    await nextTask();
    assert.equal(f.calls[2].request.method, 'GET');
    f.reply(2, details);
    const result = await save;
    assert.equal(result.status, 'failed');
    assert.equal(result.review, review);
    assert.deepEqual(result.confirmed, []);
    assert.deepEqual(result.pending, ['details', 'comment:0']);
    assert.equal(f.calls.length, 3);
    assert.equal(f.refreshes.length, 1);
  });
}

test('editor global: conserva el prefijo confirmado cuando falla un comentario y evita el reenvío automático', async (t) => {
  const f = await loadedEditor(t);
  const save = f.state.saveCardDraft(f.original, { ...f.original, comments: ['Confirmado', 'Incierto', 'Pendiente'] });
  f.reply(1, { ...details.comments[0], id: id(70), content: 'Confirmado' }, 201);
  await nextTask();
  f.fail(2, 0, '');
  await nextTask();
  const persisted = [{ ...details.comments[0], id: id(70), content: 'Confirmado' }];
  f.reply(3, { ...details, comments: persisted });
  const result = await save;
  assert.equal(result.status, 'partial');
  assert.equal(result.review, true);
  assert.deepEqual(result.confirmed, ['comment:0']);
  assert.deepEqual(result.pending, ['comment:1', 'comment:2']);
  assert.deepEqual(f.state.detail().data?.comments, persisted);
  assert.deepEqual(f.calls.map(({ request }) => request.method), ['GET', 'POST', 'POST', 'GET']);
});

test('editor global: si la escritura llega pero falla la relectura, conserva la confirmación y requiere revisión', async (t) => {
  const f = await loadedEditor(t);
  const save = f.state.saveCardDraft(f.original, { ...f.original, comments: ['Confirmado'] });
  f.reply(1, { ...details.comments[0], content: 'Confirmado' }, 201);
  await nextTask();
  f.fail(2, 503, 'SERVICE_UNAVAILABLE');
  const result = await save;
  assert.equal(result.status, 'saved');
  assert.equal(result.review, true);
  assert.deepEqual(result.confirmed, ['comment:0']);
  assert.deepEqual(result.pending, []);
  assert.ok(f.state.detail().error);
});

for (const contextChange of ['tablero', 'sesión', 'tarjeta'] as const) {
  test('editor global: descarta la respuesta anterior si cambia el ámbito de ' + contextChange, async (t) => {
    const f = await loadedEditor(t);
    const save = f.state.saveCardDraft(f.original, { ...f.original, comments: ['En vuelo', 'Pendiente'] });
    let alternate: Promise<void> | undefined;
    if (contextChange === 'tablero') f.close();
    if (contextChange === 'sesión') f.session.clear();
    if (contextChange === 'tarjeta') alternate = f.state.openDetail(secondCard.id);
    f.reply(1, { ...details.comments[0], content: 'En vuelo' }, 201);
    if (alternate) {
      f.reply(2, { card: secondCard, checklist: null, comments: [] });
      await alternate;
    }
    const result = await save;
    assert.equal(result.status, 'cancelled');
    assert.deepEqual(result.confirmed, ['comment:0']);
    assert.deepEqual(result.pending, ['comment:1']);
    assert.equal(f.calls.filter(({ request }) => request.method === 'POST').length, 1);
    assert.equal(f.state.detail().data?.card.id, alternate ? secondCard.id : undefined);
  });
}

test('editor global: valida un cambio de revisión conocido antes de cualquier escritura', async (t) => {
  const f = await loadedEditor(t);
  const reloaded = f.state.openDetail(cardId);
  f.reply(1, { ...details, card: { ...card, selectorsVersion: 'b'.repeat(64) } });
  await reloaded;
  const result = await f.state.saveCardDraft(f.original, {
    ...f.original, selectors: { ...f.original.selectors, priority: null },
  });
  assert.equal(result.review, true);
  assert.equal(result.status, 'failed');
  assert.equal(f.calls.every(({ request }) => request.method === 'GET'), true);
});

test('editor global: evita sobrescribir un checklist distinto conocido tras la relectura', async (t) => {
  const f = await loadedEditor(t);
  const reloaded = f.state.openDetail(cardId);
  f.reply(1, { ...details, checklist: { ...details.checklist, name: 'Cambio remoto' } });
  await reloaded;
  const result = await f.state.saveCardDraft(f.original, {
    ...f.original, checklist: { ...details.checklist, name: 'Borrador local' },
  });
  assert.equal(result.review, true);
  assert.match(result.error!, /checklist ha cambiado/);
  assert.equal(f.calls.length, 2);
});

test('editor global: OBSERVADOR ni siquiera publica los comentarios pendientes', async (t) => {
  const f = await loadedEditor(t, 'OBSERVADOR');
  const result = await f.state.saveCardDraft(f.original, { ...f.original, comments: ['Comentario'] });
  assert.equal(result.status, 'failed');
  assert.equal(f.calls.length, 1);
});

test('editor global: MIEMBRO no guarda un lote que incluye estructura de checklist', async (t) => {
  const f = await loadedEditor(t, 'MIEMBRO');
  const result = await f.state.saveCardDraft(f.original, {
    ...f.original, checklist: { ...details.checklist, name: 'Otro' }, comments: ['Queda pendiente'],
  });
  assert.match(result.error!, /rol/);
  assert.equal(f.calls.length, 1);
});

test('editor global: MIEMBRO completa un ítem con el identificador persistido', async (t) => {
  const f = await loadedEditor(t, 'MIEMBRO');
  const item = { ...details.checklist.items[0], completed: false };
  const changed = { ...f.original, checklist: { ...details.checklist, items: [item] } };
  const save = f.state.saveCardDraft(f.original, changed);
  assert.equal(f.calls[1].request.method, 'PATCH');
  assert.match(f.calls[1].request.url, /\/items\/[^/]+\/estado$/);
  assert.deepEqual(f.calls[1].request.body, { completed: false });
  f.reply(1, item);
  await nextTask();
  f.reply(2, { ...details, checklist: changed.checklist });
  assert.deepEqual((await save).confirmed, ['checklist:0:completeItem']);
  assert.equal(f.state.detail().data?.checklist?.items[0].completed, false);
});

for (const { field, patch, error } of [
  { field: 'título vacío', patch: { details: { title: '', description: null } }, error: /título/ },
  { field: 'comentario vacío', patch: { comments: ['   '] }, error: /comentarios/ },
  { field: 'texto ilegible', patch: { comments: ['hola\0adiós'] }, error: /comentarios/ },
  { field: 'checklist con nombre vacío', patch: { checklist: { ...details.checklist, name: ' ' } }, error: /checklist/ },
  { field: 'ítem sin descripción', patch: { checklist: { ...details.checklist,
    items: [{ ...details.checklist.items[0], description: ' ' }] } }, error: /checklist/ },
]) {
  test('editor global: valida el lote completo antes de escribir con ' + field, async (t) => {
    const f = await loadedEditor(t);
    const result = await f.state.saveCardDraft(f.original, { ...f.original, ...patch });
    assert.match(result.error!, error);
    assert.equal(f.calls.length, 1);
  });
}
