import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { BoardEvents } from '../src/common/board-events.js';
import type { Kanban } from '../src/common/kanban-projection.js';
import type { List } from '../src/common/list-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const boards = '/api/v1/tableros';
const lists = '/api/v1/listas';
const password = 'Fixture-listas-2026';
interface Actor {
  id: string;
  email: string;
  token: string;
}
let app: NestExpressApplication;
let pool: Pool;
let owner: Actor;
let member: Actor;
let observer: Actor;
let outsider: Actor;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}
function auth(req: request.Test, actor: Actor) {
  return req.set('Authorization', 'Bearer ' + actor.token);
}
function archiveIndex(id: string, actor = owner) {
  return auth(http().get(boards + '/' + id + '/listas/archivadas'), actor);
}
function create(id: string, input: object, actor = owner) {
  return auth(http().post(boards + '/' + id + '/listas'), actor).send(input);
}
function edit(id: string, input: object, actor = owner) {
  return auth(http().patch(lists + '/' + id), actor).send(input);
}
function archive(id: string, archived: boolean, actor = owner) {
  return auth(http().patch(lists + '/' + id + '/archivo'), actor).send({
    archived,
  });
}
function kanban(id: string) {
  return auth(http().get(boards + '/' + id + '/kanban'), owner);
}

async function register(name: string): Promise<Actor> {
  const email = 'kan42-' + name.toLowerCase() + '@example.org';
  await http()
    .post('/api/v1/auth/registro')
    .send({ email, name, password })
    .expect(201);
  const { body } = await http()
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);
  const { accessToken, user } = body as {
    accessToken: string;
    user: { id: string };
  };
  return { id: user.id, email, token: accessToken };
}

async function board(): Promise<string> {
  const { body } = await auth(http().post(boards), owner)
    .send({ name: 'Listas' })
    .expect(201);
  return (body as { id: string }).id;
}

async function addRole(id: string, actor: Actor, role: string) {
  await auth(http().post(boards + '/' + id + '/miembros'), owner)
    .send({ email: actor.email, role })
    .expect(201);
}

async function newList(
  id: string,
  name: string,
  wipLimit: number | null = null,
): Promise<List> {
  return (await create(id, { name, wipLimit }).expect(201)).body as List;
}

async function actions(id: string) {
  const { rows } = await pool.query<{
    accion: string;
    id_tarjeta: string | null;
    actor_nombre: string;
  }>(
    'SELECT accion, id_tarjeta, actor_nombre FROM public.historial WHERE id_tablero = $1 ORDER BY fecha_hora, id_historial',
    [id],
  );
  return rows;
}

beforeAll(async () => {
  requireIsolatedDb();
  const fixture = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = fixture.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  configureHttp(app);
  await app.init();
  pool = app.get(DatabaseService).getPool();
  [owner, member, observer, outsider] = await Promise.all(
    ['Owner', 'Member', 'Observer', 'Outsider'].map(register),
  );
});
afterAll(async () => {
  await app?.close();
});

it('scopes archived lists by board, returns only lists and applies role before state', async () => {
  const id = await board();
  const other = await board();
  await http()
    .get(boards + '/' + id + '/listas/archivadas')
    .expect(401);
  await archiveIndex(id).expect(200, []);
  await addRole(id, member, 'MIEMBRO');
  await addRole(id, observer, 'OBSERVADOR');
  const first = await newList(id, 'First');
  const second = await newList(id, 'Second');
  await newList(id, 'Active');
  const elsewhere = await newList(other, 'Elsewhere');
  await archive(second.id, true).expect(200);
  await archive(first.id, true).expect(200);
  await archive(elsewhere.id, true).expect(200);

  for (const actor of [owner, member]) {
    await archiveIndex(id, actor).expect(200, [
      { ...first, archived: true },
      { ...second, archived: true },
    ]);
  }
  await archiveIndex(id, observer).expect(403);
  const unseen = await archiveIndex(id, outsider).expect(404);
  await archiveIndex(randomUUID()).expect(404, unseen.body as object);
  await edit(elsewhere.id, { name: 'Hidden' }, member).expect(
    404,
    unseen.body as object,
  );
  await archiveIndex(id).send({ ignored: true }).expect(400);

  await auth(http().patch(boards + '/' + id + '/archivo'), owner)
    .send({ archived: true })
    .expect(200);
  await archiveIndex(id, member).expect(409, /ARCHIVED/);
  await create(id, { name: 'Hidden', wipLimit: null }).expect(409, /ARCHIVED/);
  await edit(first.id, { name: 'New' }).expect(409, /ARCHIVED/);
  await archive(first.id, false).expect(409, /ARCHIVED/);
  await archiveIndex(id, observer).expect(403);
  await archiveIndex(id, outsider).expect(404);
});

it('creates exact DTOs and places concurrent additions after archived positions', async () => {
  const id = await board();
  const initial = await create(id.toUpperCase(), {
    name: '  First ',
    wipLimit: null,
  })
    .expect(201)
    .expect('Cache-Control', 'no-store');
  expect(initial.headers.location).toBeUndefined();
  const first = initial.body as List;
  expect(first).toEqual({
    id: expect.any(String),
    boardId: id,
    name: 'First',
    position: 0,
    archived: false,
    wipLimit: null,
    category: null,
  });
  await archive(first.id, true).expect(200);
  const [a, b] = await Promise.all([
    newList(id, 'One', 1),
    newList(id, 'Max', 2_147_483_647),
  ]);
  expect([a.position, b.position].sort((x, y) => x - y)).toEqual([1, 2]);
  expect(a.wipLimit).toBe(1);
  expect(b.wipLimit).toBe(2_147_483_647);
  expect(
    (await actions(id)).filter(({ accion }) => accion === 'LIST_CREATED'),
  ).toHaveLength(3);
});

it('validates inputs, media types and roles and rejects position exhaustion without writing', async () => {
  const id = await board();
  await addRole(id, member, 'MIEMBRO');
  await addRole(id, observer, 'OBSERVADOR');
  const first = await newList(id, 'First');
  for (const actor of [member, observer, outsider]) {
    const expected = actor === outsider ? 404 : 403;
    await create(id, { name: 'Denied', wipLimit: null }, actor).expect(
      expected,
    );
    await edit(first.id, { name: 'Denied' }, actor).expect(expected);
    await archive(first.id, true, actor).expect(expected);
  }
  for (const wipLimit of [0, -1, 1.5, '1', 2_147_483_648])
    await create(id, { name: 'Invalid', wipLimit }).expect(400, /wipLimit/);
  for (const extra of [
    { category: 'TODO' },
    { position: 1 },
    { archived: false },
  ]) {
    await create(id, { name: 'Invalid', wipLimit: null, ...extra }).expect(400);
    await edit(first.id, extra).expect(400);
  }
  await create(id, { name: 'Lacks WIP' }).expect(400);
  await create(id, { name: '  ', wipLimit: null }).expect(400, /name/);
  await edit(first.id, { name: 'a'.repeat(121) }).expect(400, /name/);
  await edit(first.id, {}).expect(400);
  await edit('not-a-uuid', { name: 'Invalid' }).expect(400, /listId/);
  await edit(randomUUID(), { name: 'Missing' }).expect(404);
  await auth(http().patch(lists + '/' + first.id + '/archivo'), owner)
    .send({ archived: 'false' })
    .expect(400);
  await auth(http().post(boards + '/' + id + '/listas'), owner)
    .type('text')
    .send('Texto')
    .expect(415);
  await auth(http().patch(lists + '/' + first.id), owner)
    .set('Content-Encoding', 'gzip')
    .send({ name: 'Invalid' })
    .expect(415);
  await pool.query(
    'UPDATE public.listas SET posicion = $2 WHERE id_lista = $1',
    [first.id, 2_147_483_647],
  );
  const before = await actions(id);
  await create(id, { name: 'Overflow', wipLimit: null }).expect(
    409,
    /POSITION_LIMIT/,
  );
  expect(await actions(id)).toEqual(before);
  const {
    rows: [count],
  } = await pool.query(
    'SELECT count(*)::int AS count FROM public.listas WHERE id_tablero = $1',
    [id],
  );
  expect(count).toEqual({ count: 1 });
});

it('applies sparse patches, preserves omitted fields, and skips UPDATE for identical values', async () => {
  const id = await board();
  const list = await newList(id, 'Original', 3);
  const version = async () => {
    const {
      rows: [row],
    } = await pool.query<{ version: string }>(
      'SELECT xmin::text AS version FROM public.listas WHERE id_lista = $1',
      [list.id],
    );
    return row.version;
  };
  await edit(list.id, { name: '  Renamed  ' }).expect(200, {
    ...list,
    name: 'Renamed',
  });
  await edit(list.id, { wipLimit: 2 }).expect(200, {
    ...list,
    name: 'Renamed',
    wipLimit: 2,
  });
  await edit(list.id, { name: 'Joint', wipLimit: 5 }).expect(200, {
    ...list,
    name: 'Joint',
    wipLimit: 5,
  });
  const concurrent = await Promise.all([
    edit(list.id, { name: 'Concurrent' }),
    edit(list.id, { wipLimit: null }),
  ]);
  expect(concurrent.map(({ status }) => status)).toEqual([200, 200]);
  const final = { ...list, name: 'Concurrent', wipLimit: null };
  expect(((await kanban(id).expect(200)).body as Kanban).lists).toEqual([
    final,
  ]);

  const before = await version();
  const audit = await actions(id);
  expect(audit.filter(({ accion }) => accion === 'LIST_UPDATED')).toHaveLength(
    5,
  );
  await edit(list.id.toUpperCase(), {
    name: '  Concurrent  ',
    wipLimit: null,
  }).expect(200, final);
  expect(await version()).toBe(before);
  expect(await actions(id)).toEqual(audit);
});

async function withCards() {
  const id = await board();
  const list = await newList(id, 'Work', 3);
  await pool.query(
    "UPDATE public.listas SET categoria = 'IN_PROGRESS' WHERE id_lista = $1",
    [list.id],
  );
  const [a, b, archived, removed] = Array.from({ length: 4 }, () =>
    randomUUID(),
  );
  await pool.query(
    `INSERT INTO public.tarjetas (id_tarjeta,id_lista,id_tablero,titulo,posicion,archivada,eliminada_en)
     VALUES ($3,$1,$2,'Active A',0,false,NULL), ($4,$1,$2,'Active B',2,false,NULL),
            ($5,$1,$2,'Archived',1,true,NULL), ($6,$1,$2,'Removed',0,false,now())`,
    [list.id, id, a, b, archived, removed],
  );
  await pool.query(
    `INSERT INTO public.asignaciones (id_miembro,id_tarjeta,id_tablero)
     SELECT id_miembro,$2,id_tablero FROM public.miembros_tablero WHERE id_tablero = $1`,
    [id, a],
  );
  const {
    rows: [label],
  } = await pool.query<{ id_etiqueta: string }>(
    "INSERT INTO public.etiquetas (id_tablero,nombre,color) VALUES ($1,'Example','#FF0000') RETURNING id_etiqueta",
    [id],
  );
  await pool.query(
    'INSERT INTO public.tarjetas_etiquetas (id_tablero,id_tarjeta,id_etiqueta) VALUES ($1,$2,$3)',
    [id, a, label.id_etiqueta],
  );
  return {
    id,
    list: { ...list, category: 'IN_PROGRESS' as const },
    active: [a, b],
  };
}

async function descendants(id: string) {
  const { rows } = await pool.query(
    `SELECT 'tarjetas' AS kind, to_jsonb(t) AS data FROM public.tarjetas t WHERE id_tablero = $1
     UNION ALL SELECT 'asignaciones', to_jsonb(a) FROM public.asignaciones a WHERE id_tablero = $1
     UNION ALL SELECT 'vinculos', to_jsonb(e) FROM public.tarjetas_etiquetas e WHERE id_tablero = $1 ORDER BY 1,2`,
    [id],
  );
  return rows as unknown[];
}

it('preserves card rows, links, positions and WIP through reduction, archive and restoration', async () => {
  const { id, list, active } = await withCards();
  const before = await descendants(id);
  await edit(list.id, { wipLimit: 2 }).expect(200, { ...list, wipLimit: 2 });
  const full = (await kanban(id).expect(200)).body as Kanban;
  expect(full.wip).toEqual([
    { listId: list.id, limit: 2, activeCount: 2, available: 0, full: true },
  ]);
  const over = { ...list, wipLimit: 1 };
  await edit(list.id, { wipLimit: 1 }).expect(200, over);
  const after = (await kanban(id).expect(200)).body as Kanban;
  expect(after.cards.map(({ id: cardId }) => cardId)).toEqual(active);
  expect(after.wip).toEqual([
    { listId: list.id, limit: 1, activeCount: 2, available: 0, full: true },
  ]);

  const answers = await Promise.all([
    archive(list.id, true),
    archive(list.id, true),
  ]);
  expect(answers.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
    200, 409,
  ]);
  expect(answers.find(({ status }) => status === 409)?.body).toMatchObject({
    code: 'ALREADY_IN_STATE',
  });
  await archiveIndex(id).expect(200, [{ ...over, archived: true }]);
  await edit(list.id, { name: 'Archived' }).expect(409, /ARCHIVED/);
  const hidden = (await kanban(id).expect(200)).body as Kanban;
  expect([hidden.lists, hidden.cards, hidden.wip]).toEqual([[], [], []]);
  await archive(list.id, false).expect(200, over);
  await archive(list.id, false).expect(409, /ALREADY_IN_STATE/);
  await archiveIndex(id).expect(200, []);
  expect((await kanban(id).expect(200)).body).toEqual(after);
  expect(await descendants(id)).toEqual(before);
  const audit = await actions(id);
  expect(audit.map((event) => event.accion)).toEqual([
    'BOARD_CREATED',
    'LIST_CREATED',
    'LIST_UPDATED',
    'LIST_UPDATED',
    'LIST_ARCHIVED',
    'LIST_RESTORED',
  ]);
  expect(
    audit.every(
      (event) => event.id_tarjeta === null && event.actor_nombre === 'Owner',
    ),
  ).toBe(true);
});

it('rolls back all list mutations when history insertion fails', async () => {
  const { id, list } = await withCards();
  const before = (await kanban(id).expect(200)).body as Kanban;
  const audit = await actions(id);
  const cards = await descendants(id);
  const writer = app.get(BoardEvents);
  const append = writer.append.bind(writer);
  const fault = vi
    .spyOn(writer, 'append')
    .mockImplementation((client, actor, event) =>
      append(client, actor, { ...event, detail: '' }),
    );
  try {
    await create(id, { name: 'Must fail', wipLimit: null }).expect(500);
    await edit(list.id, { name: 'Must fail', wipLimit: 1 }).expect(500);
    await archive(list.id, true).expect(500, {
      code: 'INTERNAL_ERROR',
      message: 'Error interno',
    });
    expect((await kanban(id).expect(200)).body).toEqual(before);
    expect(await descendants(id)).toEqual(cards);
    expect(await actions(id)).toEqual(audit);
  } finally {
    fault.mockRestore();
  }
});

it('revalidates permissions after waiting for the real board of a list', async () => {
  const id = await board();
  const list = await newList(id, 'Concurrent');
  await addRole(id, member, 'ADMIN');
  const blocker = await pool.connect();
  let pending: Promise<request.Response> | undefined;
  try {
    const {
      rows: [backend],
    } = await blocker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    await blocker.query('BEGIN');
    await blocker.query(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
      [id],
    );
    pending = edit(list.id, { name: 'Denied' }, member).then(
      (response) => response,
    );
    await vi.waitFor(async () => {
      const {
        rows: [row],
      } = await pool.query<{ waiting: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE wait_event_type = 'Lock'
          AND query = 'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE'
          AND $1 = ANY(pg_blocking_pids(pid))) AS waiting`,
        [backend.pid],
      );
      expect(row.waiting).toBe(true);
    });
    await blocker.query(
      "UPDATE public.miembros_tablero SET rol = 'MIEMBRO' WHERE id_tablero = $1 AND id_usuario = $2",
      [id, member.id],
    );
    await blocker.query('COMMIT');
    expect((await pending).status).toBe(403);
    expect(((await kanban(id).expect(200)).body as Kanban).lists).toEqual([
      list,
    ]);
    expect((await actions(id)).map((row) => row.accion)).toEqual([
      'BOARD_CREATED',
      'LIST_CREATED',
      'MEMBER_ADDED',
    ]);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
    await pending;
  }
});
