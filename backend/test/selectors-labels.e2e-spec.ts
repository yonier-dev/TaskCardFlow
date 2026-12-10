import { createHash, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool, PoolClient } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { BoardEvents } from '../src/common/board-events.js';
import type { CardDetail } from '../src/common/card-detail-projection.js';
import type { Card } from '../src/common/card-projection.js';
import type { Kanban, Label } from '../src/common/kanban-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

interface Actor {
  token: string;
  email: string;
  id: string;
}

const prefix = '/api/v1';
const empty = { assigneeIds: [], labelIds: [], dueDate: null, priority: null };
const newLabel = { name: ' Proyecto ', color: '#ab12cd' };
let app: NestExpressApplication;
let pool: Pool;
let admin: Actor;
let deputy: Actor;
let member: Actor;
let observer: Actor;
let outsider: Actor;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}

function auth(call: request.Test, actor = admin) {
  return call.set('Authorization', 'Bearer ' + actor.token);
}

function put(
  cardId: string,
  version: string | undefined,
  body: object,
  actor = admin,
) {
  const call = auth(
    http().put(prefix + '/tarjetas/' + cardId + '/selectores'),
    actor,
  );
  if (version !== undefined) call.set('If-Match', '"' + version + '"');
  return call.send(body);
}

function labels(boardId: string, actor = admin) {
  return auth(
    http().post(prefix + '/tableros/' + boardId + '/etiquetas'),
    actor,
  );
}

function editLabel(labelId: string, actor = admin) {
  return auth(http().patch(prefix + '/etiquetas/' + labelId), actor);
}

function removeLabel(labelId: string, actor = admin) {
  return auth(http().delete(prefix + '/etiquetas/' + labelId), actor);
}

async function register(name: string): Promise<Actor> {
  const email = 'kan45-' + name.toLowerCase() + '@example.org';
  const password = 'Fixture-selectores-2026';
  await http()
    .post(prefix + '/auth/registro')
    .send({ email, password, name })
    .expect(201);
  const { body } = await http()
    .post(prefix + '/auth/login')
    .send({ email, password })
    .expect(200);
  const login = body as { accessToken: string; user: { id: string } };
  return { email, token: login.accessToken, id: login.user.id };
}

async function setup(actor = admin) {
  const board = await auth(http().post(prefix + '/tableros'), actor)
    .send({ name: 'Selectores' })
    .expect(201);
  const boardId = (board.body as { id: string }).id;
  const list = await auth(
    http().post(prefix + '/tableros/' + boardId + '/listas'),
    actor,
  )
    .send({ name: 'Pendientes', wipLimit: null })
    .expect(201);
  return { boardId, listId: (list.body as { id: string }).id };
}

async function join(boardId: string, actor: Actor, role: string) {
  const result = await auth(
    http().post(prefix + '/tableros/' + boardId + '/miembros'),
  )
    .send({ email: actor.email, role })
    .expect(201);
  return (result.body as { id: string }).id;
}

async function createCard(listId: string) {
  const result = await auth(
    http().post(prefix + '/listas/' + listId + '/tarjetas'),
  )
    .send({ title: 'Original', description: 'Conservar' })
    .expect(201);
  return result.body as Card;
}

async function kanban(boardId: string, actor = admin) {
  return (
    await auth(
      http().get(prefix + '/tableros/' + boardId + '/kanban'),
      actor,
    ).expect(200)
  ).body as Kanban;
}

async function detail(cardId: string) {
  return (await auth(http().get(prefix + '/tarjetas/' + cardId)).expect(200))
    .body as CardDetail;
}

async function history(boardId: string) {
  return (
    await pool.query<{
      accion: string;
      id_tarjeta: string | null;
      actor_nombre: string;
    }>(
      `SELECT accion, id_tarjeta, actor_nombre FROM public.historial
     WHERE id_tablero = $1 ORDER BY fecha_hora, id_historial`,
      [boardId],
    )
  ).rows;
}

async function cardRows(boardId: string) {
  return (
    await pool.query<{ id: string; updated: Date }>(
      `SELECT id_tarjeta AS id, fecha_actualizacion AS updated FROM public.tarjetas
     WHERE id_tablero = $1 ORDER BY id_tarjeta`,
      [boardId],
    )
  ).rows;
}

beforeAll(async () => {
  requireIsolatedDb();
  const testing = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = testing.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  configureHttp(app);
  await app.init();
  pool = app.get(DatabaseService).getPool();
  [admin, deputy, member, observer, outsider] = await Promise.all(
    ['Admin', 'Deputy', 'Member', 'Observer', 'Outsider'].map(register),
  );
});

afterAll(async () => {
  await app?.close();
});

it('replaces all selectors and shares the canonical Card across PUT, detail and Kanban', async () => {
  const { boardId, listId } = await setup();
  const assigneeIds = [
    await join(boardId, member, 'MIEMBRO'),
    await join(boardId, observer, 'OBSERVADOR'),
  ].sort();
  const first = (await labels(boardId).send(newLabel).expect(201))
    .body as Label;
  const second = (await labels(boardId).send(newLabel).expect(201))
    .body as Label;
  const labelIds = [first.id, second.id].sort();
  const card = await createCard(listId);
  await auth(http().patch(prefix + '/tarjetas/' + card.id), member)
    .send({ title: 'Texto concurrente', description: 'Texto vigente' })
    .expect(200);

  const input = {
    assigneeIds: [...assigneeIds].reverse(),
    labelIds: [...labelIds].reverse(),
    dueDate: '2028-02-29',
    priority: 'Alta',
  };
  const updated = (await put(card.id, card.selectorsVersion, input).expect(200))
    .body as Card;
  expect(updated).toEqual({
    ...card,
    title: 'Texto concurrente',
    description: 'Texto vigente',
    assigneeIds,
    labelIds,
    dueAt: '2028-02-29T00:00:00.000Z',
    priority: 'Alta',
    updatedAt: expect.any(String),
    selectorsVersion: createHash('sha256')
      .update(
        JSON.stringify([
          card.id,
          assigneeIds,
          labelIds,
          input.dueDate,
          input.priority,
        ]),
      )
      .digest('hex'),
  });
  expect(updated.updatedAt > card.updatedAt).toBe(true);
  expect((await detail(card.id)).card).toEqual(updated);
  expect((await kanban(boardId, observer)).cards).toEqual([updated]);

  const audit = await history(boardId);
  expect(audit.at(-1)).toEqual({
    accion: 'SELECTORS_UPDATED',
    id_tarjeta: card.id,
    actor_nombre: 'Admin',
  });
  const previousAssignment = (
    await pool.query(
      'SELECT * FROM public.asignaciones WHERE id_tablero = $1 AND id_miembro = $2',
      [boardId, assigneeIds[0]],
    )
  ).rows;
  await put(card.id, updated.selectorsVersion, {
    ...input,
    labelIds,
    assigneeIds: assigneeIds.map((id) => id.toUpperCase()),
  }).expect(200, updated);
  await put(card.id, card.selectorsVersion, empty).expect(412, /STALE_EDIT/);
  await put(card.id, undefined, empty).expect(428, /PRECONDITION_REQUIRED/);
  expect(await history(boardId)).toEqual(audit);
  expect((await detail(card.id)).card).toEqual(updated);

  const partial = (
    await put(card.id, updated.selectorsVersion, {
      ...input,
      assigneeIds: [assigneeIds[0]],
      labelIds: [labelIds[0]],
    }).expect(200)
  ).body as Card;
  expect(
    (
      await pool.query(
        'SELECT * FROM public.asignaciones WHERE id_tablero = $1',
        [boardId],
      )
    ).rows,
  ).toEqual(previousAssignment);
  const cleared = (
    await put(card.id, partial.selectorsVersion, empty).expect(200)
  ).body as Card;
  expect(cleared).toMatchObject({
    assigneeIds: [],
    labelIds: [],
    priority: null,
    dueAt: null,
    selectorsVersion: card.selectorsVersion,
  });
});

it('guards all four endpoints and isolates absent, foreign, archived and retired resources', async () => {
  const { boardId, listId } = await setup();
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');
  const card = await createCard(listId);
  const { id } = (await labels(boardId).send(newLabel).expect(201))
    .body as Label;
  const absent = randomUUID();

  for (const [actor, status] of [
    [member, 403],
    [observer, 403],
    [outsider, 404],
  ] as const) {
    await put(card.id, card.selectorsVersion, empty, actor).expect(status);
    await labels(boardId, actor).send(newLabel).expect(status);
    await editLabel(id, actor).send({ color: '#123456' }).expect(status);
    await removeLabel(id, actor).expect(status);
  }
  await put(absent, card.selectorsVersion, empty).expect(404);
  await labels(absent).send(newLabel).expect(404);
  await editLabel(absent).send({ name: 'Unknown' }).expect(404);
  await removeLabel(absent).expect(404);
  await http()
    .delete(prefix + '/etiquetas/' + id)
    .expect(401);

  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [card.id],
  );
  await put(card.id, card.selectorsVersion, empty).expect(409, /ARCHIVED/);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = false WHERE id_tarjeta = $1',
    [card.id],
  );
  await pool.query(
    'UPDATE public.listas SET archivada = true WHERE id_lista = $1',
    [listId],
  );
  await put(card.id, card.selectorsVersion, empty).expect(409, /ARCHIVED/);
  await pool.query(
    'UPDATE public.listas SET archivada = false WHERE id_lista = $1',
    [listId],
  );
  await pool.query(
    'UPDATE public.tableros SET archivado = true WHERE id_tablero = $1',
    [boardId],
  );
  await put(card.id, card.selectorsVersion, empty).expect(409, /ARCHIVED/);
  await labels(boardId)
    .send(newLabel)
    .expect(409, /ARCHIVED/);
  await editLabel(id)
    .send({ color: '#123456' })
    .expect(409, /ARCHIVED/);
  await removeLabel(id).expect(409, /ARCHIVED/);
  await pool.query(
    'UPDATE public.tableros SET archivado = false WHERE id_tablero = $1',
    [boardId],
  );
  await auth(http().delete(prefix + '/tarjetas/' + card.id)).expect(204);
  await put(card.id, card.selectorsVersion, empty).expect(404);
});

it('rejects invalid relations, malformed preconditions, query parameters and invalid HTTP bodies', async () => {
  const { boardId, listId } = await setup();
  const other = await setup(outsider);
  const foreignLabel = (
    await labels(other.boardId, outsider).send(newLabel).expect(201)
  ).body as Label;
  const foreignMembership = (await kanban(other.boardId, outsider)).people[0]
    .id;
  const memberId = await join(boardId, member, 'MIEMBRO');
  const card = await createCard(listId);
  const baseline = await history(boardId);
  const version = card.selectorsVersion;

  for (const assigneeIds of [[randomUUID()], [foreignMembership], [member.id]])
    await put(card.id, version, { ...empty, assigneeIds }).expect(
      409,
      /INVALID_RELATION/,
    );
  for (const labelIds of [[randomUUID()], [foreignLabel.id]])
    await put(card.id, version, { ...empty, labelIds }).expect(
      409,
      /INVALID_RELATION/,
    );
  await put(card.id, version, {
    ...empty,
    assigneeIds: [memberId, memberId.toUpperCase()],
  }).expect(400, /INVALID_RELATION/);
  await put(card.id, version, { ...empty, labelIds: [false] }).expect(
    400,
    /labelIds/,
  );
  await put(card.id, version, { ...empty, dueDate: '2026-02-29' }).expect(
    400,
    /dueDate/,
  );
  await put(card.id, version, { ...empty, priority: 'URGENTE' }).expect(
    400,
    /priority/,
  );
  for (const header of [
    '*',
    'W/"' + version + '"',
    '"' + version + '", "' + version + '"',
  ]) {
    await auth(http().put(prefix + '/tarjetas/' + card.id + '/selectores'))
      .set('If-Match', header)
      .send(empty)
      .expect(400, /VALIDATION_ERROR/);
  }
  await auth(http().put(prefix + '/tarjetas/' + card.id + '/selectores'))
    .set('If-Match', '"' + version + '"')
    .type('text')
    .send('{}')
    .expect(415);
  await labels(boardId).query({ extra: 1 }).send(newLabel).expect(400);
  await labels(boardId).type('text').send('{}').expect(415);
  await labels(boardId)
    .send({ ...newLabel, color: '#abc' })
    .expect(400, /color/);
  await labels(boardId)
    .send({ ...newLabel, name: 'x'.repeat(81) })
    .expect(400, /name/);
  expect(await history(boardId)).toEqual(baseline);
  expect((await detail(card.id)).card).toEqual(card);
});

it('edits catalog fields independently and deletes links from active, archived and retired cards', async () => {
  const { boardId, listId } = await setup();
  const created = await labels(boardId).send(newLabel).expect(201);
  const label = created.body as Label;
  expect(created.headers.location).toBeUndefined();
  expect(label).toEqual({
    id: expect.any(String),
    boardId,
    name: 'Proyecto',
    color: '#AB12CD',
  });
  const retained = (await labels(boardId).send(newLabel).expect(201))
    .body as Label;
  const active = await createCard(listId);
  const archived = await createCard(listId);
  const retired = await createCard(listId);
  const unrelated = await createCard(listId);
  for (const card of [active, archived, retired]) {
    await put(card.id, card.selectorsVersion, {
      ...empty,
      labelIds: [label.id, retained.id],
    }).expect(200);
  }
  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [archived.id],
  );
  await auth(http().delete(prefix + '/tarjetas/' + retired.id)).expect(204);
  await pool.query(
    "INSERT INTO public.checklists (id_tarjeta, nombre) VALUES ($1, 'Conservar')",
    [active.id],
  );

  const before = await detail(active.id);
  const timestamps = await cardRows(boardId);
  await editLabel(label.id)
    .send({ color: '#1010af' })
    .expect(200, { ...label, color: '#1010AF' });
  await editLabel(label.id)
    .send({ name: ' Edición ' })
    .expect(200, { ...label, color: '#1010AF', name: 'Edición' });
  const audit = await history(boardId);
  await editLabel(label.id)
    .send({ name: ' Edición ', color: '#1010af' })
    .expect(200, { ...label, color: '#1010AF', name: 'Edición' });
  await editLabel(label.id).send({}).expect(400);
  await editLabel(label.id).send({ color: null }).expect(400, /color/);
  await removeLabel(label.id).send({ extra: 1 }).expect(400);
  expect(await history(boardId)).toEqual(audit);
  expect(await detail(active.id)).toEqual(before);
  expect(await cardRows(boardId)).toEqual(timestamps);

  const deleted = await removeLabel(label.id).expect(204);
  expect(deleted.text).toBe('');
  await removeLabel(label.id).expect(404);
  await put(active.id, before.card.selectorsVersion, empty).expect(
    412,
    /STALE_EDIT/,
  );
  const after = await detail(active.id);
  expect(after.checklist).toEqual(before.checklist);
  expect(after.card.labelIds).toEqual([retained.id]);
  expect(after.card.selectorsVersion).toBe(
    createHash('sha256')
      .update(JSON.stringify([active.id, [], [retained.id], null, null]))
      .digest('hex'),
  );
  expect((await kanban(boardId)).labels).toEqual([retained]);
  const updated = await cardRows(boardId);
  for (const previous of timestamps) {
    const current = updated.find(({ id }) => id === previous.id);
    if (previous.id === unrelated.id) expect(current).toEqual(previous);
    else
      expect(current?.updated.getTime()).toBeGreaterThan(
        previous.updated.getTime(),
      );
  }
  expect(updated).toHaveLength(timestamps.length);
  const associations = (
    await pool.query<{ id_etiqueta: string }>(
      'SELECT id_etiqueta FROM public.tarjetas_etiquetas WHERE id_tablero = $1 ORDER BY id_tarjeta',
      [boardId],
    )
  ).rows;
  expect(associations).toEqual(
    Array.from({ length: 3 }, () => ({ id_etiqueta: retained.id })),
  );
  expect(await history(boardId)).toEqual([
    ...audit,
    { accion: 'LABEL_DELETED', id_tarjeta: null, actor_nombre: 'Admin' },
  ]);
});

async function blockedBoard(
  boardId: string,
  count: number,
  start: () => request.Test[],
  beforeCommit?: (client: PoolClient) => Promise<unknown>,
) {
  const blocker = await pool.connect();
  let pending: Promise<request.Response>[] = [];
  try {
    const {
      rows: [backend],
    } = await blocker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    await blocker.query('BEGIN');
    await blocker.query(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
      [boardId],
    );
    pending = start().map((call) => call.then((response) => response));
    await vi.waitFor(
      async () => {
        await blocker.query('SELECT pg_stat_clear_snapshot()');
        const {
          rows: [row],
        } = await blocker.query<{ waiting: number }>(
          `WITH RECURSIVE blocked(pid) AS (
           SELECT $1::int UNION
           SELECT a.pid FROM pg_stat_activity a JOIN blocked b ON b.pid = ANY(pg_blocking_pids(a.pid))
           WHERE a.wait_event_type = 'Lock'
         )
         SELECT count(*)::int AS waiting FROM pg_stat_activity JOIN blocked USING (pid)
         WHERE wait_event_type = 'Lock' AND pid <> $1
           AND query = 'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE'`,
          [backend.pid],
        );
        expect(row.waiting).toBe(count);
      },
      { timeout: 2000 },
    );
    await beforeCommit?.(blocker);
    await blocker.query('COMMIT');
    return await Promise.all(pending);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
    await Promise.allSettled(pending);
  }
}

it('serializes two admins holding the same revision and commits exactly one update', async () => {
  const { boardId, listId } = await setup();
  await join(boardId, deputy, 'ADMIN');
  const card = await createCard(listId);
  const replies = await blockedBoard(boardId, 2, () => [
    put(card.id, card.selectorsVersion, { ...empty, priority: 'Alta' }),
    put(card.id, card.selectorsVersion, { ...empty, priority: 'Baja' }, deputy),
  ]);
  expect(replies.map(({ status }) => status).sort((a, b) => a - b)).toEqual([200, 412]);
  expect(replies.find(({ status }) => status === 412)?.body).toMatchObject({
    code: 'STALE_EDIT',
  });
  expect((await detail(card.id)).card).toEqual(
    replies.find(({ status }) => status === 200)?.body,
  );
  expect(
    (await history(boardId)).filter(
      ({ accion }) => accion === 'SELECTORS_UPDATED',
    ),
  ).toHaveLength(1);
});

it('rechecks role and membership after waiting for the board lock', async () => {
  const { boardId, listId } = await setup();
  await join(boardId, deputy, 'ADMIN');
  const card = await createCard(listId);
  const label = (await labels(boardId).send(newLabel).expect(201))
    .body as Label;
  const audit = await history(boardId);
  const [putResult] = await blockedBoard(
    boardId,
    1,
    () => [
      put(
        card.id,
        card.selectorsVersion,
        { ...empty, priority: 'Media' },
        deputy,
      ),
    ],
    (client) =>
      client.query(
        "UPDATE public.miembros_tablero SET rol = 'MIEMBRO' WHERE id_tablero = $1 AND id_usuario = $2",
        [boardId, deputy.id],
      ),
  );
  expect(putResult.status).toBe(403);
  await pool.query(
    "UPDATE public.miembros_tablero SET rol = 'ADMIN' WHERE id_tablero = $1 AND id_usuario = $2",
    [boardId, deputy.id],
  );
  const [deleteResult] = await blockedBoard(
    boardId,
    1,
    () => [removeLabel(label.id, deputy)],
    (client) =>
      client.query(
        'DELETE FROM public.miembros_tablero WHERE id_tablero = $1 AND id_usuario = $2',
        [boardId, deputy.id],
      ),
  );
  expect(deleteResult.status).toBe(404);
  expect((await kanban(boardId)).labels).toEqual([label]);
  expect((await detail(card.id)).card).toEqual(card);
  expect(await history(boardId)).toEqual(audit);
});

it('detects a membership cascade after waiting with a previously valid revision', async () => {
  const { boardId, listId } = await setup();
  const memberId = await join(boardId, member, 'MIEMBRO');
  const card = await createCard(listId);
  const selected = (
    await put(card.id, card.selectorsVersion, {
      ...empty,
      assigneeIds: [memberId],
    }).expect(200)
  ).body as Card;
  const audit = await history(boardId);
  const [reply] = await blockedBoard(
    boardId,
    1,
    () => [put(card.id, selected.selectorsVersion, empty)],
    (client) =>
      client.query(
        'DELETE FROM public.miembros_tablero WHERE id_tablero = $1 AND id_miembro = $2',
        [boardId, memberId],
      ),
  );
  expect(reply.status).toBe(412);
  expect((await detail(card.id)).card).toMatchObject({
    assigneeIds: [],
    selectorsVersion: card.selectorsVersion,
  });
  expect(await history(boardId)).toEqual(audit);
});

it('rolls back all four mutations when PostgreSQL rejects their history events', async () => {
  const { boardId, listId } = await setup();
  const card = await createCard(listId);
  const { id } = (await labels(boardId).send(newLabel).expect(201))
    .body as Label;
  const selected = (
    await put(card.id, card.selectorsVersion, {
      ...empty,
      labelIds: [id],
    }).expect(200)
  ).body as Card;
  const before = await kanban(boardId);
  const audit = await history(boardId);
  const writer = app.get(BoardEvents);
  const append = writer.append.bind(writer);
  const fault = vi
    .spyOn(writer, 'append')
    .mockImplementation((client, actor, event) =>
      append(client, actor, { ...event, detail: '' }),
    );
  try {
    await put(card.id, selected.selectorsVersion, {
      ...empty,
      priority: 'Media',
    }).expect(500, /INTERNAL_ERROR/);
    await labels(boardId)
      .send(newLabel)
      .expect(500, /INTERNAL_ERROR/);
    await editLabel(id)
      .send({ color: '#301010' })
      .expect(500, /INTERNAL_ERROR/);
    await removeLabel(id).expect(500, /INTERNAL_ERROR/);
    expect(await kanban(boardId)).toEqual(before);
    expect(await history(boardId)).toEqual(audit);
  } finally {
    fault.mockRestore();
  }
});
