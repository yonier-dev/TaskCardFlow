import { createHash, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool, PoolClient } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { BoardEvents } from '../src/common/board-events.js';
import type { CardDetail } from '../src/common/card-detail-projection.js';
import type { Card } from '../src/common/card-projection.js';
import type { Kanban } from '../src/common/kanban-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const root = '/api/v1';
const password = 'Fixture-tarjetas-2026';
interface Actor {
  id: string;
  email: string;
  token: string;
}
let app: NestExpressApplication;
let pool: Pool;
let admin: Actor;
let member: Actor;
let observer: Actor;
let outsider: Actor;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}
function auth(req: request.Test, actor: Actor) {
  return req.set('Authorization', 'Bearer ' + actor.token);
}
function create(listId: string, input: object, actor = admin) {
  return auth(
    http().post(root + '/listas/' + listId + '/tarjetas'),
    actor,
  ).send(input);
}
function edit(cardId: string, input: object, actor = admin) {
  return auth(http().patch(root + '/tarjetas/' + cardId), actor).send(input);
}
function detail(cardId: string, actor = admin) {
  return auth(http().get(root + '/tarjetas/' + cardId), actor);
}
function remove(cardId: string, actor = admin) {
  return auth(http().delete(root + '/tarjetas/' + cardId), actor);
}

async function register(name: string): Promise<Actor> {
  const email = 'kan43-' + name.toLowerCase() + '@example.org';
  await http()
    .post(root + '/auth/registro')
    .send({ email, name, password })
    .expect(201);
  const { body } = await http()
    .post(root + '/auth/login')
    .send({ email, password })
    .expect(200);
  const { accessToken, user } = body as {
    accessToken: string;
    user: { id: string };
  };
  return { id: user.id, email, token: accessToken };
}

async function join(
  boardId: string,
  actor: Actor,
  role: string,
): Promise<string> {
  const { body } = await auth(
    http().post(root + '/tableros/' + boardId + '/miembros'),
    admin,
  )
    .send({ email: actor.email, role })
    .expect(201);
  return (body as { id: string }).id;
}

async function setup(wipLimit: number | null = null) {
  const board = await auth(http().post(root + '/tableros'), admin)
    .send({ name: 'Tarjetas' })
    .expect(201);
  const boardId = (board.body as { id: string }).id;
  const list = await auth(
    http().post(root + '/tableros/' + boardId + '/listas'),
    admin,
  )
    .send({ name: 'Pendientes', wipLimit })
    .expect(201);
  return { boardId, listId: (list.body as { id: string }).id };
}

async function newCard(
  listId: string,
  title = 'Task',
  actor = admin,
): Promise<Card> {
  const response = await create(
    listId,
    { title, description: null },
    actor,
  ).expect(201);
  return response.body as Card;
}

async function snapshot(boardId: string): Promise<Kanban> {
  return (
    await auth(
      http().get(root + '/tableros/' + boardId + '/kanban'),
      admin,
    ).expect(200)
  ).body as Kanban;
}

async function history(boardId: string) {
  const { rows } = await pool.query<{
    accion: string;
    id_tarjeta: string;
    actor_nombre: string;
  }>(
    'SELECT accion, id_tarjeta, actor_nombre FROM public.historial WHERE id_tablero = $1 ORDER BY fecha_hora,id_historial',
    [boardId],
  );
  return rows;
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
  [admin, member, observer, outsider] = await Promise.all(
    ['Admin', 'Member', 'Observer', 'Outsider'].map(register),
  );
});
afterAll(async () => {
  await app?.close();
});

it('creates the exact Card, emits Location, and shares its projection with detail and Kanban', async () => {
  const { boardId, listId } = await setup();
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');
  const response = await create(listId.toUpperCase(), {
    title: '  Task ',
    description: '  ',
  })
    .expect(201)
    .expect('Cache-Control', 'no-store');
  const card = response.body as Card;
  const revision = createHash('sha256')
    .update(JSON.stringify([card.id, [], [], null, null]))
    .digest('hex');
  expect(response.headers.location).toBe(root + '/tarjetas/' + card.id);
  expect(card).toEqual({
    id: expect.any(String),
    listId,
    title: 'Task',
    description: null,
    createdAt: expect.any(String),
    updatedAt: card.createdAt,
    dueAt: null,
    position: 0,
    archived: false,
    priority: null,
    assigneeIds: [],
    labelIds: [],
    selectorsVersion: revision,
  });
  expect(new Date(card.createdAt).toISOString()).toBe(card.createdAt);
  for (const actor of [admin, member, observer]) {
    await detail(card.id, actor).expect(200, {
      card,
      checklist: null,
      comments: [],
    });
  }
  const second = await newCard(listId, 'Member task', member);
  expect(second.position).toBe(1);
  expect((await snapshot(boardId)).cards).toEqual([card, second]);
  const audit = await history(boardId);
  expect(audit.at(-1)).toMatchObject({
    accion: 'CARD_CREATED',
    id_tarjeta: second.id,
    actor_nombre: 'Member',
  });
});

it('enforces authentication, input, access, and archive states in the right order', async () => {
  const { boardId, listId } = await setup();
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');
  const card = await newCard(listId);
  await http()
    .get(root + '/tarjetas/' + card.id)
    .expect(401);
  await detail(card.id).send({ extra: 1 }).expect(400);
  await remove(card.id).send({ extra: 1 }).expect(400);
  await detail('bad').expect(400, /cardId/);
  await create('bad', { title: 'Task', description: null }).expect(
    400,
    /listId/,
  );
  for (const input of [
    { title: ' ', description: null },
    { title: 'x'.repeat(201), description: null },
    { title: 'Task' },
    { title: 'Task', description: false },
    { title: 'Task', description: null, dueDate: null },
  ]) {
    await create(listId, input).expect(400);
  }
  await auth(http().post(root + '/listas/' + listId + '/tarjetas'), admin)
    .type('text')
    .send('Invalid')
    .expect(415);
  await create(listId, { title: 'Denied', description: null }, observer).expect(
    403,
  );
  await edit(card.id, { title: 'Denied' }, observer).expect(403);
  for (const actor of [member, observer])
    await remove(card.id, actor).expect(403);
  const missing = await detail(randomUUID()).expect(404);
  await detail(card.id, outsider).expect(404, missing.body as object);
  await edit(card.id, { title: 'Denied' }, outsider).expect(404);
  await remove(card.id, outsider).expect(404);
  await create(listId, { title: 'Denied', description: null }, outsider).expect(
    404,
  );

  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [card.id],
  );
  await detail(card.id, observer).expect(409, /ARCHIVED/);
  await edit(card.id, { title: 'Denied' }).expect(409, /ARCHIVED/);
  await remove(card.id).expect(409, /ARCHIVED/);
  await remove(card.id, member).expect(403);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = false WHERE id_tarjeta = $1',
    [card.id],
  );

  await auth(http().patch(root + '/listas/' + listId + '/archivo'), admin)
    .send({ archived: true })
    .expect(200);
  await detail(card.id).expect(409, /ARCHIVED/);
  await edit(card.id, { title: 'Denied' }).expect(409, /ARCHIVED/);
  await remove(card.id).expect(409, /ARCHIVED/);
  await create(listId, { title: 'Denied', description: null }).expect(
    409,
    /ARCHIVED/,
  );
  await auth(http().patch(root + '/listas/' + listId + '/archivo'), admin)
    .send({ archived: false })
    .expect(200);

  await auth(http().patch(root + '/tableros/' + boardId + '/archivo'), admin)
    .send({ archived: true })
    .expect(200);
  await detail(card.id).expect(409, /ARCHIVED/);
  await edit(card.id, { title: 'Denied' }).expect(409, /ARCHIVED/);
  await remove(card.id).expect(409, /ARCHIVED/);
  await create(listId, { title: 'Denied', description: null }).expect(
    409,
    /ARCHIVED/,
  );
  await detail(card.id, outsider).expect(404);
});

async function decoratedCard(wipLimit: number | null = null) {
  const { boardId, listId } = await setup(wipLimit);
  const membershipId = await join(boardId, observer, 'OBSERVADOR');
  const authorMembershipId = await join(boardId, member, 'MIEMBRO');
  const card = await newCard(listId);
  await pool.query(
    "UPDATE public.tarjetas SET prioridad = 'ALTA', fecha_vencimiento = '2028-02-29' WHERE id_tarjeta = $1",
    [card.id],
  );
  const {
    rows: [label],
  } = await pool.query<{ id_etiqueta: string }>(
    "INSERT INTO public.etiquetas (id_tablero,nombre,color) VALUES ($1,'Label','#AABBCC') RETURNING id_etiqueta",
    [boardId],
  );
  await pool.query(
    'INSERT INTO public.tarjetas_etiquetas (id_tablero,id_tarjeta,id_etiqueta) VALUES ($1,$2,$3)',
    [boardId, card.id, label.id_etiqueta],
  );
  await pool.query(
    'INSERT INTO public.asignaciones (id_tablero,id_tarjeta,id_miembro) VALUES ($1,$2,$3)',
    [boardId, card.id, membershipId],
  );
  const [checklistId, firstItem, lastItem, c1, c2, c3] = Array.from(
    { length: 6 },
    () => randomUUID(),
  );
  await pool.query(
    "INSERT INTO public.checklists (id_checklist,id_tarjeta,nombre) VALUES ($1,$2,'Checklist')",
    [checklistId, card.id],
  );
  await pool.query(
    `INSERT INTO public.items_checklist (id_checklist,id_item,descripcion,posicion,completado)
     VALUES ($1,$2,'Last',2,true), ($1,$3,'First',0,false)`,
    [checklistId, lastItem, firstItem],
  );
  await pool.query(
    `INSERT INTO public.comentarios (id_tarjeta,id_comentario,id_usuario,contenido,fecha_hora)
     VALUES ($1,$2,$5,'Former member','2025-01-01T00:00:00Z'),
            ($1,$3,$6,'Another at the same time','2025-01-01T00:00:00Z'),
            ($1,$4,$6,'Last comment','2025-01-02T00:00:00Z')`,
    [card.id, c1, c2, c3, member.id, admin.id],
  );
  await auth(
    http().delete(root + '/tableros/' + boardId + '/miembros/' + member.id),
    admin,
  ).expect(204);
  const formerMemberName = 'Old author ' + card.id.slice(0, 8);
  await pool.query(
    'UPDATE public.usuarios SET nombre = $2 WHERE id_usuario = $1',
    [member.id, formerMemberName],
  );
  return {
    boardId,
    listId,
    cardId: card.id,
    membershipId,
    authorMembershipId,
    checklistId,
    firstItem,
    lastItem,
    labelId: label.id_etiqueta,
    commentIds: [...[c1, c2].sort(), c3],
    formerCommentId: c1,
    formerMemberName,
  };
}

it('orders checklist and comments and projects the current name of an author who left the board', async () => {
  const f = await decoratedCard();
  const result = (await detail(f.cardId, observer).expect(200))
    .body as CardDetail;
  expect(result.card).toEqual((await snapshot(f.boardId)).cards[0]);
  expect(result.card).toMatchObject({
    assigneeIds: [f.membershipId],
    labelIds: [f.labelId],
    priority: 'Alta',
    dueAt: '2028-02-29T00:00:00.000Z',
    selectorsVersion: createHash('sha256')
      .update(
        JSON.stringify([
          f.cardId,
          [f.membershipId],
          [f.labelId],
          '2028-02-29',
          'Alta',
        ]),
      )
      .digest('hex'),
  });
  expect(result.checklist).toEqual({
    id: f.checklistId,
    cardId: f.cardId,
    name: 'Checklist',
    items: [
      {
        id: f.firstItem,
        checklistId: f.checklistId,
        description: 'First',
        completed: false,
      },
      {
        id: f.lastItem,
        checklistId: f.checklistId,
        description: 'Last',
        completed: true,
      },
    ],
  });
  expect(result.comments.map(({ id }) => id)).toEqual(f.commentIds);
  expect(result.comments.find(({ id }) => id === f.formerCommentId)).toEqual({
    id: f.formerCommentId,
    cardId: f.cardId,
    authorId: member.id,
    content: 'Former member',
    createdAt: '2025-01-01T00:00:00.000Z',
    authorName: f.formerMemberName,
  });
  for (const comment of result.comments) {
    expect(Object.keys(comment).sort()).toEqual([
      'authorId',
      'authorName',
      'cardId',
      'content',
      'createdAt',
      'id',
    ]);
  }
  expect(
    (await snapshot(f.boardId)).people.some(
      ({ id }) => id === f.authorMembershipId,
    ),
  ).toBe(false);
});

async function waitForBoardWaiters(
  blocker: PoolClient,
  pid: number,
  count: number,
) {
  await vi.waitFor(async () => {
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
       WHERE wait_event_type = 'Lock'
         AND query = 'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE'
         AND pid <> $1`,
      [pid],
    );
    expect(row.waiting).toBe(count);
  });
}

it('admits exactly one of two concurrent connections competing for the last WIP slot', async () => {
  const { boardId, listId } = await setup(1);
  await join(boardId, member, 'MIEMBRO');
  const blocker = await pool.connect();
  const pending: Promise<request.Response>[] = [];
  try {
    const {
      rows: [backend],
    } = await blocker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    await blocker.query('BEGIN');
    await blocker.query(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
      [boardId],
    );
    pending.push(
      create(listId, { title: 'One', description: null }).then((r) => r),
      create(listId, { title: 'Two', description: null }, member).then(
        (r) => r,
      ),
    );
    await waitForBoardWaiters(blocker, backend.pid, 2);
    await blocker.query('COMMIT');
    const replies = await Promise.all(pending);
    expect(replies.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    expect(replies.find(({ status }) => status === 409)?.body).toMatchObject({
      code: 'WIP_FULL',
    });
    expect((await snapshot(boardId)).wip).toEqual([
      { listId, limit: 1, activeCount: 1, available: 0, full: true },
    ]);
    await create(listId, { title: 'Full', description: null }).expect(
      409,
      /WIP_FULL/,
    );
    expect(
      (await history(boardId)).filter(
        ({ accion }) => accion === 'CARD_CREATED',
      ),
    ).toHaveLength(1);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
    await Promise.allSettled(pending);
  }
});

it('handles archived positions, retired gaps, capacity for two and position exhaustion', async () => {
  const { boardId, listId } = await setup();
  await pool.query(
    `INSERT INTO public.tarjetas (id_tablero,id_lista,titulo,posicion,archivada,eliminada_en)
     VALUES ($1,$2,'Archived position',5,true,NULL), ($1,$2,'Retired max',2147483647,false,now())`,
    [boardId, listId],
  );
  const [one, two] = await Promise.all([
    newCard(listId, 'One'),
    newCard(listId, 'Two'),
  ]);
  expect([one.position, two.position].sort((a, b) => a - b)).toEqual([6, 7]);
  expect((await snapshot(boardId)).wip[0]).toMatchObject({
    activeCount: 2,
    available: null,
    full: false,
  });
  await auth(http().patch(root + '/listas/' + listId), admin)
    .send({ wipLimit: 1 })
    .expect(200);
  expect((await snapshot(boardId)).wip[0]).toMatchObject({
    activeCount: 2,
    available: 0,
    full: true,
  });
  await create(listId, { title: 'Overfull', description: null }).expect(
    409,
    /WIP_FULL/,
  );
  await auth(http().patch(root + '/listas/' + listId), admin)
    .send({ wipLimit: null })
    .expect(200);
  await pool.query(
    'UPDATE public.tarjetas SET posicion = 2147483647 WHERE id_tablero = $1 AND archivada',
    [boardId],
  );
  const audit = await history(boardId);
  await create(listId, { title: 'Overflow', description: null }).expect(
    409,
    /POSITION_LIMIT/,
  );
  expect(await history(boardId)).toEqual(audit);
});

it('preserves both disjoint patches and keeps selectors, relations and timestamps on a no-op', async () => {
  const f = await decoratedCard();
  await join(f.boardId, member, 'MIEMBRO');
  const start = (await detail(f.cardId).expect(200)).body as CardDetail;
  await edit(f.cardId, {}).expect(400);
  await edit(f.cardId, { title: null }).expect(400, /title/);
  for (const selector of [
    { priority: null },
    { dueDate: null },
    { assigneeIds: [] },
    { labelIds: [] },
    { listId: f.listId },
    { archived: false },
    { position: 0 },
  ]) {
    await edit(f.cardId, { title: 'Invalid', ...selector }).expect(400);
  }
  const title = (
    await edit(f.cardId, { title: ' Renamed ' }, member).expect(200)
  ).body as Card;
  expect(title).toMatchObject({ title: 'Renamed', description: null });
  const desc = (await edit(f.cardId, { description: ' Text ' }).expect(200))
    .body as Card;
  expect(desc).toMatchObject({ title: 'Renamed', description: 'Text' });
  const both = (
    await edit(f.cardId, { title: 'Joint', description: 'Both' }).expect(200)
  ).body as Card;
  expect(both).toMatchObject({ title: 'Joint', description: 'Both' });

  const results = await Promise.all([
    edit(f.cardId, { title: 'Concurrent' }),
    edit(f.cardId, { description: null }, member),
  ]);
  expect(results.map(({ status }) => status)).toEqual([200, 200]);
  const final = (await detail(f.cardId).expect(200)).body as CardDetail;
  expect(final).toEqual({
    ...start,
    card: {
      ...start.card,
      title: 'Concurrent',
      description: null,
      updatedAt: final.card.updatedAt,
    },
  });
  expect((await snapshot(f.boardId)).cards).toEqual([final.card]);

  const rowVersion = async () => {
    const {
      rows: [row],
    } = await pool.query(
      'SELECT xmin::text AS version, fecha_actualizacion FROM public.tarjetas WHERE id_tarjeta = $1',
      [f.cardId],
    );
    return row;
  };
  const version = await rowVersion();
  const audit = await history(f.boardId);
  expect(audit.filter(({ accion }) => accion === 'CARD_UPDATED')).toHaveLength(
    5,
  );
  await edit(f.cardId.toUpperCase(), {
    title: '  Concurrent ',
    description: '  ',
  }).expect(200, final.card);
  expect(await rowVersion()).toEqual(version);
  expect(await history(f.boardId)).toEqual(audit);
});

async function cardDatabaseState(cardId: string) {
  const {
    rows: [state],
  } = await pool.query<{
    card: {
      id_tarjeta: string;
      eliminada_en: string | null;
      posicion_ocupada: number | null;
      fecha_actualizacion: string;
    };
    relations: object;
  }>(
    `SELECT to_jsonb(t) AS card, jsonb_build_object(
       'assignees', (SELECT jsonb_agg(a ORDER BY id_asignacion) FROM public.asignaciones a WHERE a.id_tarjeta = $1),
       'labels', (SELECT jsonb_agg(e ORDER BY id_etiqueta) FROM public.tarjetas_etiquetas e WHERE e.id_tarjeta = $1),
       'checklist', (SELECT to_jsonb(k) FROM public.checklists k WHERE k.id_tarjeta = $1),
       'items', (SELECT jsonb_agg(i ORDER BY id_item) FROM public.items_checklist i JOIN public.checklists k USING (id_checklist) WHERE k.id_tarjeta = $1),
       'comments', (SELECT jsonb_agg(c ORDER BY id_comentario) FROM public.comentarios c WHERE c.id_tarjeta = $1)
     ) AS relations FROM public.tarjetas t WHERE t.id_tarjeta = $1`,
    [cardId],
  );
  return state;
}

it('retires logically once, preserves relations and histories, and frees the position and WIP slot', async () => {
  const f = await decoratedCard(1);
  const before = await cardDatabaseState(f.cardId);
  const previousEvents = await history(f.boardId);
  const requests = await Promise.all([remove(f.cardId), remove(f.cardId)]);
  expect(requests.map(({ status, text }) => [status, text])).toEqual([
    [204, ''],
    [204, ''],
  ]);
  const after = await cardDatabaseState(f.cardId);
  expect(after.relations).toEqual(before.relations);
  expect(after.card.eliminada_en).toEqual(expect.any(String));
  expect(after.card).toEqual({
    ...before.card,
    eliminada_en: after.card.eliminada_en,
    posicion_ocupada: null,
    fecha_actualizacion: after.card.fecha_actualizacion,
  });
  const events = await history(f.boardId);
  expect(events.slice(0, -1)).toEqual(previousEvents);
  expect(events.at(-1)).toMatchObject({
    accion: 'CARD_REMOVED',
    id_tarjeta: f.cardId,
  });
  await detail(f.cardId).expect(404);
  await edit(f.cardId, { title: 'Removed' }).expect(404);
  await remove(f.cardId, outsider).expect(404);
  await remove(randomUUID()).expect(404);
  const empty = await snapshot(f.boardId);
  expect(empty.cards).toEqual([]);
  expect(empty.wip[0]).toMatchObject({
    activeCount: 0,
    available: 1,
    full: false,
  });
  await auth(http().patch(root + '/listas/' + f.listId + '/archivo'), admin)
    .send({ archived: true })
    .expect(200);
  await remove(f.cardId).expect(204);
  await detail(f.cardId).expect(404);
  await auth(http().patch(root + '/listas/' + f.listId + '/archivo'), admin)
    .send({ archived: false })
    .expect(200);
  expect((await newCard(f.listId, 'Reused position')).position).toBe(0);
  expect(await cardDatabaseState(f.cardId)).toEqual(after);
  expect(
    (await history(f.boardId)).filter(
      ({ accion }) => accion === 'CARD_REMOVED',
    ),
  ).toHaveLength(1);
  await auth(http().patch(root + '/tableros/' + f.boardId + '/archivo'), admin)
    .send({ archived: true })
    .expect(200);
  await remove(f.cardId).expect(409, /ARCHIVED/);
});

it('rolls back creation, text changes and retirement when the history CHECK fails', async () => {
  const f = await decoratedCard();
  const prior = await snapshot(f.boardId);
  const state = await cardDatabaseState(f.cardId);
  const audit = await history(f.boardId);
  const writer = app.get(BoardEvents);
  const write = writer.append.bind(writer);
  const fault = vi
    .spyOn(writer, 'append')
    .mockImplementation((client, actor, event) =>
      write(client, actor, { ...event, detail: '' }),
    );
  try {
    const failure = await create(f.listId, {
      title: 'Failed',
      description: null,
    }).expect(500);
    expect(failure.headers.location).toBeUndefined();
    await edit(f.cardId, { title: 'Failed' }).expect(500);
    await remove(f.cardId).expect(500, {
      code: 'INTERNAL_ERROR',
      message: 'Error interno',
    });
    expect(await snapshot(f.boardId)).toEqual(prior);
    expect(await cardDatabaseState(f.cardId)).toEqual(state);
    expect(await history(f.boardId)).toEqual(audit);
  } finally {
    fault.mockRestore();
  }
});

it('revalidates the current role after a pending card edit acquires its board lock', async () => {
  const { boardId, listId } = await setup();
  await join(boardId, member, 'MIEMBRO');
  const card = await newCard(listId);
  const audit = await history(boardId);
  const blocker = await pool.connect();
  let pending: Promise<request.Response> | undefined;
  try {
    const {
      rows: [backend],
    } = await blocker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid');
    await blocker.query('BEGIN');
    await blocker.query(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
      [boardId],
    );
    pending = edit(card.id, { title: 'Denied' }, member).then(
      (response) => response,
    );
    await waitForBoardWaiters(blocker, backend.pid, 1);
    await blocker.query(
      "UPDATE public.miembros_tablero SET rol = 'OBSERVADOR' WHERE id_tablero = $1 AND id_usuario = $2",
      [boardId, member.id],
    );
    await blocker.query('COMMIT');
    expect((await pending).status).toBe(403);
    await detail(card.id, member).expect(200, {
      card,
      checklist: null,
      comments: [],
    });
    expect(await history(boardId)).toEqual(audit);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
    await pending;
  }
});

it('preserves independent session and board access across role changes, restoration and WIP', async () => {
  const participant = await register('Transversal');
  const { body: login } = await http()
    .post(root + '/auth/login')
    .send({ email: participant.email, password })
    .expect(200);
  const secondSession = {
    ...participant,
    token: (login as { accessToken: string }).accessToken,
  };
  const { boardId, listId } = await setup(1);
  await join(boardId, participant, 'MIEMBRO');
  const card = await newCard(listId, 'Antes de archivar', participant);
  const rolePath =
    root + '/tableros/' + boardId + '/miembros/' + participant.id;
  const archivePath = root + '/tableros/' + boardId + '/archivo';

  await auth(http().patch(archivePath), admin)
    .send({ archived: true })
    .expect(200);
  await detail(card.id, secondSession).expect(409, /ARCHIVED/);
  await auth(http().patch(archivePath), admin)
    .send({ archived: false })
    .expect(200);
  await auth(http().patch(rolePath), admin)
    .send({ role: 'OBSERVADOR' })
    .expect(200);
  const beforeRejections = await history(boardId);
  await edit(card.id, { title: 'No autorizado' }, participant).expect(403);
  await auth(http().post(root + '/auth/logout'), participant).expect(204, '');
  await detail(card.id, participant).expect(401);
  await auth(http().post(root + '/auth/logout'), participant).expect(204, '');

  const restored = (await detail(card.id, secondSession).expect(200))
    .body as CardDetail;
  expect(restored.card).toEqual(card);
  const kanban = await snapshot(boardId);
  expect(kanban.cards).toEqual([card]);
  expect(kanban.wip).toEqual([
    { listId, limit: 1, activeCount: 1, available: 0, full: true },
  ]);
  expect(await history(boardId)).toEqual(beforeRejections);

  await remove(card.id).expect(204);
  const latest = await snapshot(boardId);
  expect(latest.cards).toEqual([]);
  expect(latest.wip).toEqual([
    { listId, limit: 1, activeCount: 0, available: 1, full: false },
  ]);
  await auth(http().delete(rolePath), admin).expect(204);
  await detail(card.id, secondSession).expect(404);
  await auth(http().get(root + '/tableros'), secondSession).expect(200, []);
  expect((await history(boardId)).map(({ accion }) => accion)).toEqual([
    ...beforeRejections.map(({ accion }) => accion),
    'CARD_REMOVED',
    'MEMBER_REMOVED',
  ]);
});

function move(cardId: string, body: object, actor: Actor = admin) {
  return auth(
    http().patch(root + '/tarjetas/' + cardId + '/mover'),
    actor,
  ).send(body);
}

async function setupBoardWithLists(
  wipLimits: (number | null)[],
): Promise<{ boardId: string; listIds: string[] }> {
  const board = await auth(http().post(root + '/tableros'), admin)
    .send({ name: 'Kan-44' })
    .expect(201);
  const boardId = (board.body as { id: string }).id;
  const listIds: string[] = [];
  for (let i = 0; i < wipLimits.length; i++) {
    const list = await auth(
      http().post(root + '/tableros/' + boardId + '/listas'),
      admin,
    )
      .send({ name: 'Lista ' + i, wipLimit: wipLimits[i] })
      .expect(201);
    listIds.push((list.body as { id: string }).id);
  }
  return { boardId, listIds };
}

async function cardsInList(
  listId: string,
  actor: Actor = admin,
): Promise<Card[]> {
  const { boardId } = await pool
    .query<{ id_tablero: string }>(
      'SELECT id_tablero FROM public.listas WHERE id_lista = $1',
      [listId],
    )
    .then((r) => ({ boardId: r.rows[0].id_tablero }));
  const kanban = await auth(
    http().get(root + '/tableros/' + boardId + '/kanban'),
    actor,
  ).expect(200);
  return (kanban.body as Kanban).cards.filter((c) => c.listId === listId);
}

function positionsOf(cards: Card[]): number[] {
  return cards.map((c) => c.position).sort((a, b) => a - b);
}

async function createCards(
  listId: string,
  titles: string[],
  actor: Actor = admin,
): Promise<Card[]> {
  const result: Card[] = [];
  for (const title of titles) {
    result.push(await newCard(listId, title, actor));
  }
  return result;
}

it('moves a card within the same list to a middle position', async () => {
  const { boardId, listIds } = await setupBoardWithLists([null]);
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');
  const cards = await createCards(listIds[0], ['A', 'B', 'C', 'D', 'E']);
  const target = cards[2];

  const response = await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: cards[4].id,
  }).expect(200);

  expect(response.body.lists).toHaveLength(1);
  expect(response.body.lists[0].listId).toBe(listIds[0]);
  const after = response.body.lists[0].cards;
  expect(after.map((c: any) => c.id)).toEqual([
    cards[0].id,
    cards[1].id,
    cards[3].id,
    target.id,
    cards[4].id,
  ]);
  expect(positionsOf(after)).toEqual([0, 1, 2, 3, 4]);
  const audit = await history(boardId);
  expect(audit.at(-1)).toMatchObject({
    accion: 'CARD_REORDERED',
    id_tarjeta: target.id,
  });
});

it('moves a card to the beginning of the same list', async () => {
  const { listIds } = await setupBoardWithLists([null]);
  const cards = await createCards(listIds[0], ['A', 'B', 'C']);
  const target = cards[2];

  await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: cards[0].id,
  }).expect(200);

  const after = await cardsInList(listIds[0]);
  expect(after.map((c: any) => c.id)).toEqual([
    target.id,
    cards[0].id,
    cards[1].id,
  ]);
  expect(positionsOf(after)).toEqual([0, 1, 2]);
});

it('moves a card to the end of the same list with beforeId null', async () => {
  const { listIds } = await setupBoardWithLists([null]);
  const cards = await createCards(listIds[0], ['A', 'B', 'C']);
  const target = cards[0];

  await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: null,
  }).expect(200);

  const after = await cardsInList(listIds[0]);
  expect(after.map((c: any) => c.id)).toEqual([
    cards[1].id,
    cards[2].id,
    target.id,
  ]);
  expect(positionsOf(after)).toEqual([0, 1, 2]);
});

it('moves a card to an empty destination list', async () => {
  const { listIds } = await setupBoardWithLists([null, null]);
  const cards = await createCards(listIds[0], ['A', 'B']);
  const target = cards[1];

  const response = await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[1],
    beforeId: null,
  }).expect(200);

  expect(response.body.lists).toHaveLength(2);
  expect(response.body.lists[0].listId).toBe(listIds[0]);
  expect(response.body.lists[1].listId).toBe(listIds[1]);
  expect(response.body.lists[0].cards.map((c: any) => c.id)).toEqual([
    cards[0].id,
  ]);
  expect(response.body.lists[1].cards.map((c: any) => c.id)).toEqual([
    target.id,
  ]);
  expect(response.body.lists[1].wip.activeCount).toBe(1);
});

it('moves a card between two lists preserving order of the others', async () => {
  const { listIds } = await setupBoardWithLists([null, null]);
  const cards = await createCards(listIds[0], ['A', 'B', 'C']);
  const target = cards[1];
  await createCards(listIds[1], ['X', 'Y']);

  const response = await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[1],
    beforeId: null,
  }).expect(200);

  expect(response.body.lists[0].cards.map((c: any) => c.id)).toEqual([
    cards[0].id,
    cards[2].id,
  ]);
  const destIds = response.body.lists[1].cards.map((c: any) => c.id);
  expect(destIds).toHaveLength(3);
  expect(destIds).toContain(target.id);
  expect(positionsOf(response.body.lists[0].cards)).toEqual([0, 1]);
  expect(positionsOf(response.body.lists[1].cards)).toEqual([0, 1, 2]);
});

it('returns the current snapshot without changes for a self-anchor', async () => {
  const { boardId, listIds } = await setupBoardWithLists([null]);
  const cards = await createCards(listIds[0], ['A', 'B', 'C']);
  const target = cards[1];
  const before = await cardsInList(listIds[0]);
  const eventsBefore = await history(boardId);

  const moveResponse = await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: target.id,
  }).expect(200);

  expect(moveResponse.body.lists).toHaveLength(1);
  expect(moveResponse.body.lists[0].listId).toBe(listIds[0]);
  expect(moveResponse.body.lists[0].cards.map((c: any) => c.id)).toEqual(
    before.map((c: any) => c.id),
  );
  expect(moveResponse.body.lists[0].wip).toEqual(expect.any(Object));

  const after = await cardsInList(listIds[0]);
  expect(after.map((c: any) => c.id)).toEqual(before.map((c: any) => c.id));
  expect(await history(boardId)).toEqual(eventsBefore);
});

it('rejects unauthenticated requests', async () => {
  const { listIds } = await setupBoardWithLists([null]);
  const card = await newCard(listIds[0]);
  await http()
    .patch(root + '/tarjetas/' + card.id + '/mover')
    .send({
      sourceId: listIds[0],
      destinationId: listIds[0],
      beforeId: null,
    })
    .expect(401);
});

it('rejects MIEMBRO and OBSERVADOR movement', async () => {
  const { boardId, listIds } = await setupBoardWithLists([null]);
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');
  const card = await newCard(listIds[0]);
  await move(
    card.id,
    { sourceId: listIds[0], destinationId: listIds[0], beforeId: null },
    member,
  ).expect(403);
  await move(
    card.id,
    { sourceId: listIds[0], destinationId: listIds[0], beforeId: null },
    observer,
  ).expect(403);
});

it('rejects an inexistent card', async () => {
  const { listIds } = await setupBoardWithLists([null]);
  await move('00000000-0000-4000-8000-000000000000', {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: null,
  }).expect(404);
});

it('rejects a wrong source list (STALE_SOURCE)', async () => {
  const { boardId, listIds } = await setupBoardWithLists([null, null]);
  await join(boardId, member, 'MIEMBRO');
  const card = await newCard(listIds[0]);
  await move(card.id, {
    sourceId: listIds[1],
    destinationId: listIds[0],
    beforeId: null,
  }).expect(409, /STALE_SOURCE/);
});

it('rejects an inexistent destination list', async () => {
  const { listIds } = await setupBoardWithLists([null]);
  const card = await newCard(listIds[0]);
  await move(card.id, {
    sourceId: listIds[0],
    destinationId: '00000000-0000-4000-8000-000000000000',
    beforeId: null,
  }).expect(404);
});

it('rejects a card from another board as destination', async () => {
  const { listIds } = await setupBoardWithLists([null]);
  const other = await auth(http().post(root + '/tableros'), admin)
    .send({ name: 'Otro' })
    .expect(201);
  const otherBoardId = (other.body as { id: string }).id;
  const otherList = await auth(
    http().post(root + '/tableros/' + otherBoardId + '/listas'),
    admin,
  )
    .send({ name: 'Otra lista', wipLimit: null })
    .expect(201);
  const otherListId = (otherList.body as { id: string }).id;
  const card = await newCard(listIds[0]);

  await move(card.id, {
    sourceId: listIds[0],
    destinationId: otherListId,
    beforeId: null,
  }).expect(404);

  await detail(card.id, outsider).expect(404);
});

it('rejects an invalid anchor (STALE_ANCHOR)', async () => {
  const { boardId, listIds } = await setupBoardWithLists([null, null]);
  await join(boardId, member, 'MIEMBRO');
  const card = await newCard(listIds[0]);
  const otherCard = await newCard(listIds[1]);

  // Anchor in another list
  await move(card.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: otherCard.id,
  }).expect(409, /STALE_ANCHOR/);

  // Self anchor across lists
  await move(card.id, {
    sourceId: listIds[0],
    destinationId: listIds[1],
    beforeId: card.id,
  }).expect(409, /STALE_ANCHOR/);

  // Inexistent anchor
  await move(card.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: '00000000-0000-4000-8000-000000000000',
  }).expect(409, /STALE_ANCHOR/);
});

it('rejects archived or removed resources', async () => {
  const { listIds } = await setupBoardWithLists([null, null]);
  const card = await newCard(listIds[0]);

  await pool.query(
    'UPDATE public.tarjetas SET eliminada_en = now() WHERE id_tarjeta = $1',
    [card.id],
  );
  await move(card.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: null,
  }).expect(404);

  await pool.query(
    'UPDATE public.tarjetas SET eliminada_en = NULL WHERE id_tarjeta = $1',
    [card.id],
  );
  await pool.query(
    'UPDATE public.listas SET archivada = true WHERE id_lista = $1',
    [listIds[0]],
  );
  await move(card.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: null,
  }).expect(409, /ARCHIVED/);
  const other = await newCard(listIds[1]);
  await move(other.id, {
    sourceId: listIds[1],
    destinationId: listIds[0],
    beforeId: null,
  }).expect(409, /ARCHIVED/);
});

it('rejects invalid DTO', async () => {
  const { listIds } = await setupBoardWithLists([null]);
  const card = await newCard(listIds[0]);
  for (const body of [
    { sourceId: listIds[0] },
    { sourceId: listIds[0], destinationId: listIds[0] },
    { sourceId: 'bad', destinationId: listIds[0], beforeId: null },
    { sourceId: listIds[0], destinationId: 'bad', beforeId: null },
    { sourceId: listIds[0], destinationId: listIds[0], beforeId: 'bad' },
    { sourceId: listIds[0], destinationId: listIds[0], beforeId: undefined },
    {},
  ]) {
    await move(card.id, body).expect(400);
  }
});

it('respects WIP when moving to a list with available capacity', async () => {
  const { listIds } = await setupBoardWithLists([null, 2]);
  await createCards(listIds[1], ['X', 'Y']); // destino lleno (limit 2, active 2)
  const cards = await createCards(listIds[0], ['A']);
  const target = cards[0];

  await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[1],
    beforeId: null,
  }).expect(409, /WIP_FULL/);

  // Ahora con capacidad
  await auth(http().patch(root + '/listas/' + listIds[1]), admin)
    .send({ wipLimit: null })
    .expect(200);
  const response = await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[1],
    beforeId: null,
  }).expect(200);
  expect(response.body.lists[1].wip.full).toBe(false);
});

it('reorders within a list that reached its WIP limit', async () => {
  const { listIds } = await setupBoardWithLists([2]);
  await createCards(listIds[0], ['A', 'B']);
  const cards = await cardsInList(listIds[0]);

  // Reorden interno no consume cupo
  const reply = await move(cards[1].id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: cards[0].id,
  }).expect(200);
  expect(reply.body.lists[0].cards.map(({ id }: Card) => id)).toEqual([
    cards[1].id,
    cards[0].id,
  ]);
  expect(reply.body.lists[0].wip).toMatchObject({ activeCount: 2, full: true });
});

it.each(['move', 'create'] as const)(
  'serializes move and %s for the last WIP slot',
  async (op) => {
    const {
      boardId,
      listIds: [sourceId, destinationId],
    } = await setupBoardWithLists([null, 1]);
    const [first, second] = await createCards(sourceId, ['A', 'B']);
    const before = await history(boardId);
    const body = { sourceId, destinationId, beforeId: null };
    const blocker = await pool.connect();
    const pending: Promise<request.Response>[] = [];
    try {
      const {
        rows: [backend],
      } = await blocker.query<{ pid: number }>(
        'SELECT pg_backend_pid() AS pid',
      );
      await blocker.query('BEGIN');
      await blocker.query(
        'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
        [boardId],
      );
      const rival =
        op === 'move'
          ? move(second.id, body)
          : create(destinationId, { title: 'C', description: null });
      for (const call of [move(first.id, body), rival]) {
        pending.push(call.timeout({ deadline: 3000 }).then((reply) => reply));
      }
      await waitForBoardWaiters(blocker, backend.pid, 2);
      await blocker.query('COMMIT');
      const replies = await Promise.all(pending);
      const [winner] = replies.filter(
        ({ status }) => status === 200 || status === 201,
      );
      expect(winner).toBeDefined();
      expect(replies.map(({ status }) => status).sort((a, b) => a - b)).toEqual(
        [winner.status, 409],
      );
      expect(replies.find(({ status }) => status === 409)?.body).toMatchObject({
        code: 'WIP_FULL',
      });

      const kanban = await snapshot(boardId);
      const destination = kanban.cards.filter(
        ({ listId }) => listId === destinationId,
      );
      expect(destination).toHaveLength(1);
      expect(destination[0].position).toBe(0);
      expect(kanban.cards).toHaveLength(winner.status === 201 ? 3 : 2);
      for (const listId of [sourceId, destinationId]) {
        const positions = positionsOf(
          kanban.cards.filter((card) => card.listId === listId),
        );
        expect(new Set(positions).size).toBe(positions.length);
      }
      expect(
        kanban.wip.find(({ listId }) => listId === destinationId),
      ).toMatchObject({
        limit: 1,
        activeCount: 1,
        available: 0,
        full: true,
      });
      const after = await history(boardId);
      expect(after.slice(0, before.length)).toEqual(before);
      expect(after.slice(before.length)).toEqual([
        expect.objectContaining({
          accion: winner.status === 201 ? 'CARD_CREATED' : 'CARD_MOVED',
          id_tarjeta: destination[0].id,
        }),
      ]);
    } finally {
      try {
        await blocker.query('ROLLBACK');
      } finally {
        blocker.release();
        await Promise.allSettled(pending);
      }
    }
  },
);

interface PhysicalCard {
  id_tarjeta: string;
  id_lista: string;
  posicion: number;
  posicion_ocupada: number | null;
  fecha_actualizacion: string;
  archivada: boolean;
  eliminada_en: string | null;
}

async function physicalCards(boardId: string, db: Pool | PoolClient = pool) {
  const { rows } = await db.query<{ card: PhysicalCard }>(
    `SELECT to_jsonb(c) AS card FROM public.tarjetas c
     WHERE id_tablero = $1 ORDER BY id_tarjeta`,
    [boardId],
  );
  return Object.fromEntries(rows.map(({ card }) => [card.id_tarjeta, card]));
}

async function mixedMoveFixture() {
  const {
    boardId,
    listIds: [sourceId, destinationId],
  } = await setupBoardWithLists([null, 4]);
  const [keep, target, retired, archived, tail] = await createCards(sourceId, [
    'Keep',
    'Target',
    'Retired',
    'Archived',
    'Tail',
  ]);
  const [anchor, destinationTail] = await createCards(destinationId, [
    'Anchor',
    'Destination tail',
  ]);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [archived.id],
  );
  await auth(http().delete(root + '/tarjetas/' + retired.id), admin).expect(
    204,
  );

  return {
    boardId,
    sourceId,
    destinationId,
    target,
    keep,
    retired,
    archived,
    tail,
    anchor,
    destinationTail,
    input: { sourceId, destinationId, beforeId: anchor.id },
  };
}

it('rolls back all changes when the history event fails', async () => {
  const fixture = await mixedMoveFixture();
  const { boardId, sourceId, destinationId, target, input } = fixture;
  const [before, prior, audit] = await Promise.all([
    physicalCards(boardId),
    snapshot(boardId),
    history(boardId),
  ]);

  const writer = app.get(BoardEvents);
  const write = writer.append.bind(writer);
  let beforeEvent: Awaited<ReturnType<typeof physicalCards>> | undefined;
  let injectedSqlState: string | undefined;
  const fault = vi
    .spyOn(writer, 'append')
    .mockImplementation(async (client, actor, event) => {
      beforeEvent = await physicalCards(boardId, client);
      try {
        await write(client, actor, { ...event, detail: '' });
      } catch (error) {
        injectedSqlState = (error as { code?: string }).code;
        throw error;
      }
    });
  try {
    const failure = await move(target.id, input).expect(500);
    expect(failure.body).toMatchObject({
      code: 'INTERNAL_ERROR',
      message: 'Error interno',
    });
    expect(fault).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({
        boardId,
        cardId: target.id,
        action: 'CARD_MOVED',
      }),
    );
    expect(injectedSqlState).toBe('23514');
    expect(beforeEvent).toMatchObject({
      [target.id]: { id_lista: destinationId, posicion: 0 },
      [fixture.archived.id]: { id_lista: sourceId, posicion: 1 },
      [fixture.tail.id]: { id_lista: sourceId, posicion: 2 },
      [fixture.anchor.id]: { id_lista: destinationId, posicion: 1 },
      [fixture.destinationTail.id]: { id_lista: destinationId, posicion: 2 },
    });
    expect(await physicalCards(boardId)).toEqual(before);
    expect(await snapshot(boardId)).toEqual(prior);
    expect(await history(boardId)).toEqual(audit);
  } finally {
    fault.mockRestore();
  }
});

it('compacts archived rows and reuses a retired position during an effective move', async () => {
  const {
    boardId,
    sourceId,
    destinationId,
    target,
    keep,
    retired,
    archived,
    tail,
    anchor,
    destinationTail,
    input,
  } = await mixedMoveFixture();
  const before = await physicalCards(boardId);
  const audit = await history(boardId);

  const response = await move(target.id, input).expect(200);
  const after = await physicalCards(boardId);
  expect(before[archived.id].posicion).toBe(3);
  expect(before[retired.id].posicion).toBe(2);
  expect(before[retired.id].eliminada_en).not.toBeNull();
  for (const [card, listId, position] of [
    [archived, sourceId, 1],
    [tail, sourceId, 2],
    [target, destinationId, 0],
    [anchor, destinationId, 1],
    [destinationTail, destinationId, 2],
  ] as const) {
    expect(after[card.id]).toEqual({
      ...before[card.id],
      id_lista: listId,
      posicion: position,
      posicion_ocupada: position,
      fecha_actualizacion: expect.any(String),
    });
    expect(after[card.id].fecha_actualizacion).not.toBe(
      before[card.id].fecha_actualizacion,
    );
  }
  expect(after[keep.id]).toEqual(before[keep.id]);
  expect(after[retired.id]).toEqual(before[retired.id]);
  expect(after[retired.id].posicion_ocupada).toBeNull();
  for (const listId of [sourceId, destinationId]) {
    const occupied = Object.values(after)
      .filter((row) => row.id_lista === listId)
      .map((row) => row.posicion_ocupada)
      .filter((position) => position !== null)
      .sort((a, b) => a - b);
    expect(occupied).toEqual([0, 1, 2]);
  }

  const kanban = await snapshot(boardId);
  expect(
    kanban.cards.filter((card) => card.listId === sourceId).map(({ id }) => id),
  ).toEqual([keep.id, tail.id]);
  expect(
    kanban.cards
      .filter((card) => card.listId === destinationId)
      .map(({ id }) => id),
  ).toEqual([target.id, anchor.id, destinationTail.id]);
  expect(kanban.wip).toEqual([
    {
      listId: sourceId,
      limit: null,
      activeCount: 2,
      available: null,
      full: false,
    },
    {
      listId: destinationId,
      limit: 4,
      activeCount: 3,
      available: 1,
      full: false,
    },
  ]);
  expect(response.body.lists).toEqual(
    [sourceId, destinationId].map((listId) => ({
      listId,
      cards: kanban.cards.filter((card) => card.listId === listId),
      wip: kanban.wip.find((row) => row.listId === listId),
    })),
  );
  expect(await history(boardId)).toEqual([
    ...audit,
    expect.objectContaining({ accion: 'CARD_MOVED', id_tarjeta: target.id }),
  ]);
});

it('keeps final positions consistent and unique across lists', async () => {
  const { listIds } = await setupBoardWithLists([null, null]);
  const cards = await createCards(listIds[0], ['A', 'B', 'C']);
  await createCards(listIds[1], ['X', 'Y']);

  const target = cards[1];
  await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[1],
    beforeId: null,
  }).expect(200);

  const list0 = await cardsInList(listIds[0]);
  const list1 = await cardsInList(listIds[1]);
  expect(positionsOf(list0)).toEqual([0, 1]);
  expect(positionsOf(list1)).toEqual([0, 1, 2]);
  const allIds = [...list0, ...list1].map((c: any) => c.id);
  expect(new Set(allIds).size).toBe(allIds.length);
});

it('does not emit events for no-op moves', async () => {
  const { boardId, listIds } = await setupBoardWithLists([null]);
  const cards = await createCards(listIds[0], ['A', 'B', 'C']);
  const target = cards[1];
  const eventsBefore = await history(boardId);

  // Same anchor position: already after cards[0] and before cards[2]
  await move(target.id, {
    sourceId: listIds[0],
    destinationId: listIds[0],
    beforeId: cards[2].id,
  }).expect(200);

  expect(await history(boardId)).toEqual(eventsBefore);
});

it('moves the last active card into available WIP alongside an archived card', async () => {
  const {
    boardId,
    listIds: [sourceId, destinationId],
  } = await setupBoardWithLists([null, 1]);
  const source = await newCard(sourceId);
  const archived = await newCard(destinationId);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [archived.id],
  );
  const reply = await move(source.id, {
    sourceId,
    destinationId,
    beforeId: null,
  }).expect(200);
  const kanban = await snapshot(boardId);
  expect(reply.body.lists).toEqual(
    [sourceId, destinationId].map((listId) => ({
      listId,
      cards: kanban.cards.filter((card) => card.listId === listId),
      wip: kanban.wip.find((wip) => wip.listId === listId),
    })),
  );
  expect(reply.body.lists[0].cards).toEqual([]);
  expect(reply.body.lists[1].cards).toEqual([
    expect.objectContaining({ id: source.id, position: 1 }),
  ]);
});

it.each([
  ['archived card', 409, /ARCHIVED/],
  ['archived anchor', 409, /STALE_ANCHOR/],
  ['retired anchor', 409, /STALE_ANCHOR/],
  ['retired card with stale source', 404, /NOT_FOUND/],
] as const)('rejects a move involving a %s', async (scenario, status, code) => {
  const {
    boardId,
    listIds: [sourceId, destinationId],
  } = await setupBoardWithLists([null, null]);
  const moving = await newCard(sourceId);
  const [archived, retired] = await createCards(destinationId, [
    'Archived',
    'Retired',
  ]);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [archived.id],
  );
  await pool.query(
    'UPDATE public.tarjetas SET eliminada_en = now() WHERE id_tarjeta = $1',
    [retired.id],
  );
  const before = await history(boardId);
  const calls = {
    'archived card': () =>
      move(archived.id, {
        sourceId: destinationId,
        destinationId: sourceId,
        beforeId: null,
      }),
    'archived anchor': () =>
      move(moving.id, { sourceId, destinationId, beforeId: archived.id }),
    'retired anchor': () =>
      move(moving.id, { sourceId, destinationId, beforeId: retired.id }),
    'retired card with stale source': () =>
      move(retired.id, { sourceId, destinationId, beforeId: null }),
  };
  await calls[scenario]().expect(status, code);
  expect(await history(boardId)).toEqual(before);
});

it('preserves timestamps and history when archived cards alone would change order', async () => {
  const {
    boardId,
    listIds: [listId],
  } = await setupBoardWithLists([null]);
  const [first, archived, last] = await createCards(listId, [
    'First',
    'Archived',
    'Last',
  ]);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [archived.id],
  );
  const rows = () =>
    pool
      .query(
        'SELECT id_tarjeta, posicion, fecha_actualizacion FROM public.tarjetas WHERE id_lista = $1 ORDER BY posicion',
        [listId],
      )
      .then(({ rows: result }) => result);
  const before = await rows();
  const audit = await history(boardId);
  await move(first.id, {
    sourceId: listId,
    destinationId: listId,
    beforeId: last.id,
  }).expect(200);
  expect(await rows()).toEqual(before);
  expect(await history(boardId)).toEqual(audit);
});

it('changes timestamps only for rows that move and leaves retired positions intact', async () => {
  const {
    listIds: [listId],
  } = await setupBoardWithLists([null]);
  const [first, second, third, retired] = await createCards(listId, [
    'A',
    'B',
    'C',
    'Retired',
  ]);
  await pool.query(
    'UPDATE public.tarjetas SET eliminada_en = now() WHERE id_tarjeta = $1',
    [retired.id],
  );
  const rows = () =>
    pool
      .query<{ id: string; position: number; updated: string }>(
        'SELECT id_tarjeta AS id, posicion AS position, fecha_actualizacion::text AS updated FROM public.tarjetas WHERE id_lista = $1 ORDER BY posicion',
        [listId],
      )
      .then(({ rows: result }) => result);
  const [beforeFirst, beforeSecond, beforeThird, beforeRetired] = await rows();
  await move(third.id, {
    sourceId: listId,
    destinationId: listId,
    beforeId: second.id,
  }).expect(200);
  const [afterFirst, afterThird, afterSecond, afterRetired] = await rows();
  expect(afterFirst).toEqual({ ...beforeFirst, id: first.id, position: 0 });
  expect(afterRetired).toEqual(beforeRetired);
  expect(afterSecond).toMatchObject({ id: second.id, position: 2 });
  expect(afterThird).toMatchObject({ id: third.id, position: 1 });
  expect(afterSecond.updated).not.toBe(beforeSecond.updated);
  expect(afterThird.updated).not.toBe(beforeThird.updated);
});

it('allows exit from an overfull list and compacts existing maximum positions', async () => {
  const {
    listIds: [sourceId, destinationId],
  } = await setupBoardWithLists([null, null]);
  const [first, second] = await createCards(sourceId, ['A', 'B']);
  const anchor = await newCard(destinationId);
  await pool.query(
    'UPDATE public.tarjetas SET posicion = 2147483647 WHERE id_tarjeta = ANY($1::uuid[])',
    [[second.id, anchor.id]],
  );
  await auth(http().patch(root + '/listas/' + sourceId), admin)
    .send({ wipLimit: 1 })
    .expect(200);
  const reply = await move(second.id, {
    sourceId,
    destinationId,
    beforeId: anchor.id,
  }).expect(200);
  expect(reply.body.lists[0].cards).toEqual([
    expect.objectContaining({ id: first.id, position: 0 }),
  ]);
  expect(reply.body.lists[1].cards).toEqual([
    expect.objectContaining({ id: second.id, position: 0 }),
    expect.objectContaining({ id: anchor.id, position: 1 }),
  ]);
});

it('rejects query parameters, outsiders and revoked or invalid sessions', async () => {
  const {
    listIds: [listId],
  } = await setupBoardWithLists([null]);
  const card = await newCard(listId);
  const body = { sourceId: listId, destinationId: listId, beforeId: null };
  await move(card.id, body).query({ unexpected: '1' }).expect(400);
  await move(card.id, body, outsider).expect(404);
  await move(card.id, body, { ...admin, token: 'invalid' }).expect(401);
  const participant = await register('move-revoked');
  const {
    boardId,
    listIds: [otherList],
  } = await setupBoardWithLists([null]);
  await join(boardId, participant, 'ADMIN');
  const other = await newCard(otherList);
  await auth(http().post(root + '/auth/logout'), participant).expect(204);
  await move(
    other.id,
    { sourceId: otherList, destinationId: otherList, beforeId: null },
    participant,
  ).expect(401);
});
