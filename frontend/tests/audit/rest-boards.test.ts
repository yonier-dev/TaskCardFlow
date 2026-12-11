import '@angular/compiler';
import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpRequest, HttpResponse } from '@angular/common/http';
import { createEnvironmentInjector, ɵChangeDetectionScheduler, ɵEffectScheduler } from '@angular/core';
import { Subject } from 'rxjs';
import { Session } from '../../src/app/core/auth/session';
import { API_BASE_URL } from '../../src/app/core/http/api-url';
import { authInterceptor } from '../../src/app/core/http/auth.interceptor';
import { BoardsHttp } from '../../src/app/features/boards/rest/boards-http';
import { BoardsState } from '../../src/app/features/boards/rest/boards-state';
import { type BoardSummaryDto, toBoardContext, toMember } from '../../src/app/features/boards/rest/board.dto';

const uuid = (suffix: number) => '10000000-0000-4000-8000-' + String(suffix).padStart(12, '0');
const user = { id: uuid(1), name: 'Persona', email: 'persona@example.test', photo: null };
const board = { id: uuid(2), name: 'Tablero', creatorId: uuid(3), role: 'ADMIN' as const,
  createdAt: '2026-12-09T00:00:00.000Z', archived: false };
const member = { id: uuid(4), userId: user.id, boardId: board.id, name: user.name, email: user.email,
  isCreator: false, role: 'ADMIN' as const };
const base = 'http://localhost:3000/api/v1';
const context = (summary: BoardSummaryDto = board) => ({ board: summary, lists: [], cards: [], labels: [], people: [], wip: [] });
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

function setup(t: TestContext) {
  const calls: { request: HttpRequest<unknown>; reply: Subject<HttpResponse<unknown>> }[] = [];
  const queue = new Set<{ run(): void }>();
  const schedule = (node: { run(): void }) => {
    queue.add(node);
    queueMicrotask(() => { if (queue.delete(node)) node.run(); });
  };
  const injector = createEnvironmentInjector([
    Session, BoardsHttp, BoardsState,
    { provide: DOCUMENT, useValue: { baseURI: 'http://localhost:4200/', defaultView: new EventTarget() } },
    { provide: API_BASE_URL, useValue: base },
    { provide: ɵEffectScheduler, useValue: { add: schedule, schedule, remove: (node: { run(): void }) => queue.delete(node) } },
    { provide: ɵChangeDetectionScheduler, useValue: { notify() {} } },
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
  const signIn = (identity = user, token = 'fixture.jwt.one') =>
    session.establish(session.beginLogin(), { token, expiresIn: 3600, user: identity });
  signIn();
  const state = injector.get(BoardsState);
  function reply(n: number, body: unknown, status = 200) {
    calls[n].reply.next(new HttpResponse({ body, status }));
    calls[n].reply.complete();
  }
  function fail(n: number, status: number, code: string) {
    calls[n].reply.error(new HttpErrorResponse({ status, error: { code, message: 'Detalle del servidor' } }));
  }
  async function open(dto = context()) {
    state.openBoard(dto.board.id);
    reply(calls.length - 1, dto);
    await tick();
  }
  return { calls, state, session, signIn, reply, fail, open };
}

test('BOARDS-01 adapta IDs distintos y agrupa tarjetas, incluidas listas vacías y WIP de EP-11', () => {
  const list = { id: uuid(10), boardId: board.id, name: 'Lista', category: null, position: 0, archived: false, wipLimit: null };
  const card = { id: uuid(11), listId: list.id, title: 'Tarjeta', description: null, createdAt: board.createdAt,
    updatedAt: board.createdAt, dueAt: null, position: 0, archived: false, priority: null, assigneeIds: [member.id],
    labelIds: [], selectorsVersion: 'a'.repeat(64) };
  const view = toBoardContext({ ...context(), lists: [list, { ...list, id: uuid(12) }], cards: [card],
    people: [member], wip: [{ listId: list.id, limit: null, available: null, activeCount: 1, full: false }] });
  assert.deepEqual(view.people, [{ id: member.id, userId: member.userId, name: member.name }]);
  assert.deepEqual(view.lists.map((item) => item.cards.length), [1, 0]);
  assert.equal(view.lists[0].wip?.available, null);
  assert.equal(view.lists[0].cards[0].selectorsVersion, card.selectorsVersion);
  assert.notEqual(toMember(member).id, toMember(member).userId);
});

test('BOARDS-02 inventario single-flight, alta vacía y actualizaciones de nombre y archivo', async (t) => {
  const f = setup(t);
  const load = f.state.loadInventory();
  assert.equal(f.state.loadInventory(), load);
  assert.equal(f.calls[0].request.url, base + '/tableros');
  assert.equal(f.calls[0].request.headers.get('Authorization'), 'Bearer fixture.jwt.one');
  f.reply(0, []);
  await load;
  const creating = f.state.saveBoard('create', ' Tablero ');
  assert.deepEqual(f.calls[1].request.body, { name: 'Tablero' });
  assert.equal(f.calls[1].request.method, 'POST');
  assert.equal((await f.state.saveBoard('create', 'Duplicado')).saved, false);
  f.reply(1, board, 201);
  assert.deepEqual((await creating).board, board);
  f.reply(2, [board]);
  await tick();
  const renamed = { ...board, name: 'Renombrado' };
  const rename = f.state.saveBoard('rename', renamed.name, board);
  assert.equal(f.calls[3].request.url, base + '/tableros/' + board.id);
  f.reply(3, renamed);
  await rename;
  f.reply(4, [renamed]);
  await tick();
  const archive = f.state.saveBoard('archive', '', renamed);
  assert.equal(f.calls[5].request.url, base + '/tableros/' + board.id + '/archivo');
  assert.deepEqual(f.calls[5].request.body, { archived: true });
  const archived = { ...renamed, archived: true };
  f.reply(5, archived);
  await archive;
  f.reply(6, [archived]);
  await tick();
  const restore = f.state.saveBoard('restore', '', archived);
  assert.deepEqual(f.calls[7].request.body, { archived: false });
  f.reply(7, renamed);
  await restore;
  f.reply(8, [renamed]);
  await f.open(context(renamed));
  assert.deepEqual(f.state.context().data?.lists, []);
});

test('BOARDS-03 miembros: ADMIN consulta y agrega, protege al creador y gestiona por userId', async (t) => {
  const f = setup(t);
  await f.open();
  const load = f.state.openRoster(board.id);
  f.reply(1, [member]);
  await load;
  const creator = { ...member, isCreator: true };
  assert.equal((await f.state.remove(board.id, creator)).saved, false);
  assert.equal((await f.state.changeRole(board.id, creator, 'MIEMBRO')).saved, false);
  const add = f.state.add(board.id, ' NUEVO@Example.test ', 'OBSERVADOR');
  assert.deepEqual(f.calls[2].request.body, { email: 'nuevo@example.test', role: 'OBSERVADOR' });
  f.fail(2, 409, 'MEMBER_DUPLICATE');
  assert.match((await add).error!, /ya pertenece/);
  // Una relectura del padrón se comparte con la apertura del diálogo.
  f.reply(3, [member]);
  await tick();
  const other = { ...member, id: uuid(20), userId: uuid(21) };
  const change = f.state.changeRole(board.id, other, 'MIEMBRO');
  assert.match(f.calls[4].request.url, new RegExp('/miembros/' + other.userId + '$'));
  f.reply(4, { ...other, role: 'MIEMBRO' });
  await tick();
  f.reply(5, context());
  assert.equal((await change).saved, true);
  f.reply(6, [member, other]);
  await tick();
  const removal = f.state.remove(board.id, other);
  assert.equal(f.calls[7].request.method, 'DELETE');
  assert.equal(f.calls[7].request.body, null);
  f.reply(7, null, 204);
  await tick();
  f.reply(8, context());
  assert.equal((await removal).saved, true);
  f.reply(9, [member]);
});

test('BOARDS-04 MIEMBRO y OBSERVADOR conservan contexto sin consulta ni mutación del padrón', async (t) => {
  const f = setup(t);
  for (const role of ['MIEMBRO', 'OBSERVADOR'] as const) {
    await f.open(context({ ...board, role }));
    const count = f.calls.length;
    await f.state.openRoster(board.id);
    assert.equal((await f.state.add(board.id, member.email, 'ADMIN')).saved, false);
    assert.equal(f.calls.length, count);
    assert.equal(f.state.members().data, null);
  }
});

test('BOARDS-05 autodegradación y autoeliminación purgan el padrón y el acceso correspondiente', async (t) => {
  const f = setup(t);
  await f.open();
  const roster = f.state.openRoster(board.id);
  f.reply(1, [member]);
  await roster;
  const downgrade = f.state.changeRole(board.id, member, 'MIEMBRO');
  f.reply(2, { ...member, role: 'MIEMBRO' });
  await tick();
  assert.equal(f.state.members().data, null);
  assert.equal(f.state.context().data?.board.role, 'MIEMBRO');
  f.reply(3, [{ ...board, role: 'MIEMBRO' }]);
  f.reply(4, context({ ...board, role: 'MIEMBRO' }));
  assert.equal((await downgrade).saved, true);
  await f.open();
  const removal = f.state.remove(board.id, member);
  f.reply(6, null, 204);
  assert.equal((await removal).saved, true);
  assert.equal(f.state.lost(), true);
  assert.equal(f.state.context().data, null);
  assert.equal(f.state.members().data, null);
  f.reply(7, []);
  assert.ok(f.session.user());
});

test('BOARDS-06 cambio de tablero y sesión descarta lecturas y escrituras obsoletas', async (t) => {
  const f = setup(t);
  f.state.openBoard(board.id);
  const next = { ...board, id: uuid(22) };
  f.state.openBoard(next.id);
  f.reply(0, context());
  f.reply(1, context(next));
  await tick();
  assert.equal(f.state.context().data?.board.id, next.id);
  void f.state.openRoster(next.id);
  const write = f.state.add(next.id, 'nuevo@example.test', 'MIEMBRO');
  f.session.clear();
  f.signIn({ ...user, id: uuid(23) }, 'fixture.jwt.two');
  assert.equal(f.state.context().data, null);
  f.reply(2, [member]);
  f.reply(3, member, 201);
  assert.equal((await write).saved, false);
  assert.equal(f.state.members().data, null);
  const fresh = f.state.loadInventory();
  assert.equal(f.calls[4].request.headers.get('Authorization'), 'Bearer fixture.jwt.two');
  f.reply(4, []);
  await fresh;
});

test('BOARDS-07 404 de alta se distingue de pérdida de acceso mediante EP-11; 403 mantiene sesión', async (t) => {
  const f = setup(t);
  await f.open();
  const missing = f.state.add(board.id, 'sin-cuenta@example.test', 'MIEMBRO');
  f.fail(1, 404, 'NOT_FOUND');
  await tick();
  f.reply(2, context());
  assert.match((await missing).error!, /No hay una cuenta/);
  const forbidden = f.state.add(board.id, 'real@example.test', 'MIEMBRO');
  f.fail(3, 403, 'FORBIDDEN');
  await tick();
  f.reply(4, context({ ...board, role: 'OBSERVADOR' }));
  assert.match((await forbidden).error!, /permisos/);
  assert.equal(f.state.members().data, null);
  assert.ok(f.session.user());
});

test('BOARDS-08 una escritura incierta se reconcilia por lectura y nunca se reintenta automáticamente', async (t) => {
  const f = setup(t);
  const save = f.state.saveBoard('create', 'Incierto');
  f.fail(0, 0, 'NETWORK');
  assert.match((await save).error!, /No se pudo confirmar/);
  assert.deepEqual(f.calls.map((x) => x.request.method), ['POST', 'GET']);
  f.reply(1, [board]);
  await tick();
  assert.deepEqual(f.state.inventory().data, [board]);
});

test('ST04 aplica el perfil a lecturas previas o en vuelo y respeta proyecciones posteriores', async (t) => {
  const c = setup(t);
  const original = { ...context(), people: [member] };
  await c.open(original);
  const roster = c.state.openRoster(board.id);
  c.reply(c.calls.length - 1, [member]);
  await roster;

  const inFlight = c.state.loadContext();
  const oldRequest = c.calls.length - 1;
  c.session.updateUser(c.session.currentGeneration()!, { ...user, name: 'Edición local', email: 'local@example.test' });
  assert.equal(c.state.context().data?.people[0]?.name, 'Edición local');
  assert.equal(c.state.members().data?.[0]?.email, 'local@example.test');
  c.reply(oldRequest, original);
  await inFlight;
  assert.equal(c.state.context().data?.people[0]?.name, 'Edición local');

  const latest = { ...member, name: 'Nombre recibido después' };
  const refresh = c.state.loadContext();
  c.reply(c.calls.length - 1, { ...original, people: [latest] });
  await refresh;
  const rosterRefresh = c.state.openRoster(board.id);
  c.reply(c.calls.length - 1, [latest]);
  await rosterRefresh;
  assert.equal(c.state.context().data?.people[0]?.name, latest.name);
  assert.equal(c.state.members().data?.[0]?.name, latest.name);
});

test('ST08 carga informes protegidos bajo demanda y conserva el orden y los valores del servidor', async (t) => {
  const f = setup(t);
  await f.open();
  const scope = base + '/tableros/' + board.id;
  assert.equal(f.calls.length, 1);
  const history = f.state.loadHistory(board.id);
  const metrics = f.state.loadMetrics(board.id);
  assert.equal(f.state.loadHistory(board.id), history);
  assert.equal(f.state.history().loading, true);
  assert.equal(f.state.metrics().loading, true);
  for (const [i, path] of [[1, '/historial'], [2, '/metricas']] as const) {
    const request = f.calls[i].request;
    assert.equal(request.method, 'GET');
    assert.equal(request.urlWithParams, scope + path);
    assert.equal(request.body, null);
    assert.equal(request.headers.get('Authorization'), 'Bearer fixture.jwt.one');
  }
  const activity = [
    { id: uuid(30), boardId: board.id, cardId: uuid(31), actorId: user.id, actorName: null,
      action: 'CARD_REMOVED', detail: 'Retiró una tarjeta', createdAt: board.createdAt },
    { id: uuid(29), boardId: board.id, cardId: null, actorId: user.id, actorName: 'Nombre histórico',
      action: 'BOARD_RENAMED', detail: 'Renombró el tablero', createdAt: board.createdAt },
  ];
  const snapshot = { total: 5, completed: null, inProgress: null, rows: [
    { id: uuid(41), name: 'Vacía', count: 0, relative: 0 },
    { id: uuid(40), name: 'Con tarjetas', count: 5, relative: 100 },
  ] };
  f.reply(1, activity);
  f.reply(2, snapshot);
  await Promise.all([history, metrics]);
  assert.deepEqual(f.state.history(), { data: activity, loading: false, error: '' });
  assert.deepEqual(f.state.metrics(), { data: snapshot, loading: false, error: '' });
  f.state.closeHistory(board.id);
  f.state.closeMetrics(board.id);
  const emptyHistory = f.state.loadHistory(board.id);
  const emptyMetrics = f.state.loadMetrics(board.id);
  f.reply(3, []);
  f.reply(4, { ...snapshot, total: 0, rows: [] });
  await Promise.all([emptyHistory, emptyMetrics]);
  assert.deepEqual(f.state.history().data, []);
  assert.deepEqual(f.state.metrics().data, { total: 0, rows: [], completed: null, inProgress: null });
});

test('ST08 limita la lectura al ADMIN del tablero activo y permite reintentar un fallo', async (t) => {
  const f = setup(t);
  for (const summary of [
    { ...board, role: 'MIEMBRO' as const }, { ...board, role: 'OBSERVADOR' as const }, { ...board, archived: true },
  ]) {
    await f.open(context(summary));
    const before = f.calls.length;
    await f.state.loadHistory(board.id);
    await f.state.loadMetrics(board.id);
    assert.equal(f.calls.length, before);
  }
  await f.open();
  await f.state.loadHistory(uuid(88));
  assert.equal(f.calls.length, 4);
  const history = f.state.loadHistory(board.id);
  f.fail(4, 503, 'DATABASE_UNAVAILABLE');
  await history;
  assert.equal(f.state.history().data, null);
  assert.match(f.state.history().error, /cargar/);
  const retry = f.state.loadHistory(board.id);
  f.reply(5, []);
  await retry;
  assert.deepEqual(f.state.history(), { data: [], loading: false, error: '' });

  const metrics = f.state.loadMetrics(board.id);
  f.fail(6, 403, 'FORBIDDEN');
  await metrics;
  assert.equal(f.state.metrics().data, null);
  assert.match(f.state.metrics().error, /administrador/);
  assert.match(f.calls[7].request.url, /\/kanban$/);
  f.reply(7, context({ ...board, role: 'MIEMBRO' }));
  await tick();
  assert.deepEqual(f.state.metrics(), { data: null, loading: false, error: '' });
  assert.equal(f.state.history().data, null);
});

test('ST08 descarta resultados al cerrar, cambiar de tablero o cerrar sesión', async (t) => {
  const f = setup(t);
  await f.open();
  const history = f.state.loadHistory(board.id);
  f.state.closeHistory(board.id);
  f.reply(1, [{ id: uuid(10) }]);
  await history;
  assert.equal(f.state.history().data, null);

  const metrics = f.state.loadMetrics(board.id);
  const next = { ...board, id: uuid(22) };
  await f.open(context(next));
  f.reply(2, { total: 20, rows: [], completed: null, inProgress: null });
  await metrics;
  assert.equal(f.state.metrics().data, null);

  const current = f.state.loadHistory(next.id);
  f.fail(4, 401, 'UNAUTHENTICATED');
  await current;
  assert.equal(f.session.user(), null);
  assert.equal(f.state.history().data, null);
});
