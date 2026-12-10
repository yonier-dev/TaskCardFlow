import { createHash, randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { BoardsRepository } from '../src/boards/boards.repository.js';
import type { BoardSummary } from '../src/common/board-access.js';
import { BoardEvents } from '../src/common/board-events.js';
import {
  KanbanProjection,
  type Kanban,
} from '../src/common/kanban-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const base = '/api/v1/tableros';
const password = 'Ficticio-kanban-2026';
interface Actor {
  id: string;
  token: string;
}
let app: NestExpressApplication;
let pool: Pool;
let admin: Actor;
let member: Actor;
let observer: Actor;
let stranger: Actor;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}
function bearer(actor: Actor) {
  return 'Bearer ' + actor.token;
}
function inventory(actor: Actor) {
  return http().get(base).set('Authorization', bearer(actor));
}
function create(actor: Actor, name: string) {
  return http().post(base).set('Authorization', bearer(actor)).send({ name });
}
function rename(actor: Actor, id: string, name: string) {
  return http()
    .patch(base + '/' + id)
    .set('Authorization', bearer(actor))
    .send({ name });
}
function archive(actor: Actor, id: string, archived: boolean) {
  return http()
    .patch(base + '/' + id + '/archivo')
    .set('Authorization', bearer(actor))
    .send({ archived });
}
function kanban(actor: Actor, id: string) {
  return http()
    .get(base + '/' + id + '/kanban')
    .set('Authorization', bearer(actor));
}

async function signIn(email: string): Promise<Actor> {
  const { body } = await http()
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);
  const { user, accessToken } = body as {
    user: { id: string };
    accessToken: string;
  };
  return { id: user.id, token: accessToken };
}

async function register(name: string): Promise<Actor> {
  const email = 'kan39-' + name.toLowerCase() + '@example.org';
  await http()
    .post('/api/v1/auth/registro')
    .send({ email, name, password })
    .expect(201);
  return signIn(email);
}

async function newBoard(name: string, actor = admin): Promise<BoardSummary> {
  const { body } = await create(actor, name).expect(201);
  return body as BoardSummary;
}

async function addMember(
  boardId: string,
  actor: Actor,
  role: string,
  joined = '2025-01-01T00:00:00.000Z',
) {
  const id = randomUUID();
  await pool.query(
    'INSERT INTO public.miembros_tablero (id_miembro, id_tablero, id_usuario, rol, fecha_ingreso) VALUES ($1, $2, $3, $4, $5)',
    [id, boardId, actor.id, role, joined],
  );
  return id;
}

async function eventLog(boardId: string) {
  const { rows } = await pool.query<{
    accion: string;
    id_usuario: string;
    actor_nombre: string;
    id_tarjeta: string | null;
  }>(
    'SELECT accion, id_usuario, actor_nombre, id_tarjeta FROM public.historial WHERE id_tablero = $1 ORDER BY fecha_hora, id_historial',
    [boardId],
  );
  return rows;
}

async function tableCounts() {
  const {
    rows: [counts],
  } = await pool.query<Record<string, string>>(
    `WITH fixture_boards AS (
       SELECT id_tablero FROM public.tableros WHERE id_creador = $1
     )
     SELECT (SELECT count(*) FROM fixture_boards) AS boards,
            (SELECT count(*) FROM public.miembros_tablero JOIN fixture_boards USING (id_tablero)) AS members,
            (SELECT count(*) FROM public.historial JOIN fixture_boards USING (id_tablero)) AS events`,
    [admin.id],
  );
  return counts;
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
  [admin, member, observer, stranger] = await Promise.all(
    ['Admin', 'Member', 'Observer', 'Stranger'].map(register),
  );
});
afterAll(async () => {
  await app?.close();
});

it('requires authentication and rejects a revoked session', async () => {
  const id = randomUUID();
  await http().get(base).expect(401);
  await http().post(base).send({ name: 'Test' }).expect(401);
  await http()
    .patch(base + '/' + id)
    .send({ name: 'Test' })
    .expect(401);
  await http()
    .patch(base + '/' + id + '/archivo')
    .send({ archived: true })
    .expect(401);
  await http()
    .get(base + '/' + id + '/kanban')
    .expect(401);
  const session = await signIn('kan39-admin@example.org');
  await http()
    .post('/api/v1/auth/logout')
    .set('Authorization', bearer(session))
    .expect(204);
  await inventory(session).expect(401);
  await create(session, 'Revoked').expect(401);
});

it('creates an empty board with the creator membership and a durable event', async () => {
  await inventory(admin).expect(200, []);
  await inventory(admin).send({ unexpected: true }).expect(400);
  const result = await create(admin, '  Proyecto vacío  ')
    .expect(201)
    .expect('Cache-Control', 'no-store');
  expect(result.headers.location).toBeUndefined();
  const board = result.body as BoardSummary;
  expect(board).toEqual({
    id: expect.any(String),
    creatorId: admin.id,
    name: 'Proyecto vacío',
    createdAt: expect.any(String),
    archived: false,
    role: 'ADMIN',
  });
  expect(new Date(board.createdAt).toISOString()).toBe(board.createdAt);
  const {
    rows: [membership],
  } = await pool.query<{ id_miembro: string; rol: string }>(
    'SELECT id_miembro, rol FROM public.miembros_tablero WHERE id_tablero = $1 AND id_usuario = $2',
    [board.id, admin.id],
  );
  expect(membership.rol).toBe('ADMIN');
  expect(await eventLog(board.id)).toEqual([
    {
      accion: 'BOARD_CREATED',
      id_usuario: admin.id,
      actor_nombre: 'Admin',
      id_tarjeta: null,
    },
  ]);
  await kanban(admin, board.id).send({ unexpected: true }).expect(400);
  await kanban(admin, board.id).expect(200, {
    board,
    lists: [],
    cards: [],
    people: [{ id: membership.id_miembro, userId: admin.id, name: 'Admin' }],
    labels: [],
    wip: [],
  });
});

it('lists only current memberships, including archived boards, with stable order', async () => {
  await inventory(observer).expect(200, []);
  const first = await newBoard('First membership');
  const second = await newBoard('Second membership');
  const third = await newBoard('Latest membership');
  await newBoard('Foreign board', stranger);
  await addMember(first.id, member, 'OBSERVADOR');
  await addMember(second.id, member, 'MIEMBRO');
  await addMember(third.id, member, 'ADMIN');
  await archive(admin, second.id, true).expect(200);
  await pool.query(
    "UPDATE public.tableros SET fecha_creacion = '2025-01-01T00:00:00Z' WHERE id_tablero = ANY($1)",
    [[first.id, second.id]],
  );
  const { body } = await inventory(member).expect(200);
  const summaries = body as BoardSummary[];
  expect(summaries.map((row) => row.id)).toEqual([
    ...[first.id, second.id].sort(),
    third.id,
  ]);
  expect(summaries).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        id: first.id,
        role: 'OBSERVADOR',
        archived: false,
      }),
      expect.objectContaining({
        id: second.id,
        role: 'MIEMBRO',
        archived: true,
      }),
      expect.objectContaining({ id: third.id, role: 'ADMIN' }),
    ]),
  );
});

it('rolls back board and event after membership and deferred-FK failures', async () => {
  const repository = app.get(BoardsRepository);
  const actual = repository.create.bind(repository);
  const before = await tableCounts();
  const fault = vi.spyOn(repository, 'create');
  try {
    fault.mockImplementationOnce(async (client, actorId, name) => {
      const created = await actual(client, actorId, name);
      await client.query(
        "INSERT INTO public.miembros_tablero (id_tablero, id_usuario, rol) VALUES ($1, $2, 'ADMIN')",
        [created.board.id_tablero, actorId],
      );
      return created;
    });
    await create(admin, 'Membership rollback').expect(500, {
      code: 'INTERNAL_ERROR',
      message: 'Error interno',
    });
    expect(await tableCounts()).toEqual(before);

    fault.mockImplementationOnce(async (client, actorId, name) => {
      const created = await actual(client, actorId, name);
      await client.query(
        'DELETE FROM public.miembros_tablero WHERE id_tablero = $1',
        [created.board.id_tablero],
      );
      return created;
    });
    await create(admin, 'Deferred FK rollback').expect(500, {
      code: 'INTERNAL_ERROR',
      message: 'Error interno',
    });
    expect(await tableCounts()).toEqual(before);
  } finally {
    fault.mockRestore();
  }
});

it('rolls back creation, rename, archive and restore when the history CHECK fails', async () => {
  const board = await newBoard('Before history failure');
  const archived = await newBoard('Before restore failure');
  await archive(admin, archived.id, true).expect(200);
  const before = await tableCounts();
  const events = app.get(BoardEvents);
  const actual = events.append.bind(events);
  const fault = vi
    .spyOn(events, 'append')
    .mockImplementation((client, actor, event) =>
      actual(client, actor, { ...event, detail: '' }),
    );
  try {
    await create(admin, 'History rollback').expect(500);
    await rename(admin, board.id, 'Must roll back').expect(500);
    await archive(admin, board.id, true).expect(500);
    await archive(admin, archived.id, false).expect(500);
    expect(await tableCounts()).toEqual(before);
    const result = await kanban(admin, board.id).expect(200);
    expect((result.body as Kanban).board.name).toBe(board.name);
    await kanban(admin, archived.id).expect(409, /ARCHIVED/);
  } finally {
    fault.mockRestore();
  }
});

it('validates bodies and IDs and avoids updating an unchanged canonical name', async () => {
  const board = await newBoard('Renaming');
  const version = async () => {
    const {
      rows: [row],
    } = await pool.query<{ version: string }>(
      'SELECT xmin::text AS version FROM public.tableros WHERE id_tablero = $1',
      [board.id],
    );
    return row.version;
  };
  await rename(admin, 'bad-id', 'Name').expect(400, {
    code: 'VALIDATION_ERROR',
    message: 'Solicitud no válida',
    field: 'boardId',
  });
  await rename(admin, board.id, 'x'.repeat(121)).expect(400);
  await rename(admin, board.id, '  ').expect(400);
  await http()
    .patch(base + '/' + board.id)
    .set('Authorization', bearer(admin))
    .send({ name: 'Test', role: 'ADMIN' })
    .expect(400);
  await http()
    .patch(base + '/' + board.id + '/archivo')
    .set('Authorization', bearer(admin))
    .send({ archived: 'false' })
    .expect(400);
  await http()
    .post(base)
    .set('Authorization', bearer(admin))
    .type('text')
    .send('text')
    .expect(415);
  await http()
    .patch(base + '/' + board.id)
    .set('Authorization', bearer(admin))
    .set('Content-Encoding', 'gzip')
    .send({ name: 'Name' })
    .expect(415);
  await http()
    .post(base)
    .set('Authorization', bearer(admin))
    .send({ name: 'x'.repeat(256 * 1024) })
    .expect(413);
  const result = await rename(
    admin,
    board.id.toUpperCase(),
    '  Nuevo nombre  ',
  ).expect(200);
  expect(result.body).toEqual({ ...board, name: 'Nuevo nombre' });
  const after = await version();
  await rename(admin, board.id, 'Nuevo nombre ').expect(
    200,
    result.body as object,
  );
  expect(await version()).toBe(after);
  expect((await eventLog(board.id)).map((row) => row.accion)).toEqual([
    'BOARD_CREATED',
    'BOARD_RENAMED',
  ]);
});

it('enforces role and scope before revealing archive state', async () => {
  const board = await newBoard('Roles');
  await addMember(board.id, member, 'MIEMBRO');
  await addMember(board.id, observer, 'OBSERVADOR');
  for (const actor of [member, observer]) {
    await rename(actor, board.id, 'Denied').expect(403);
    await archive(actor, board.id, true).expect(403);
    await kanban(actor, board.id).expect(200);
  }
  const foreign = await kanban(stranger, board.id).expect(404);
  await kanban(stranger, randomUUID()).expect(404, foreign.body as object);
  await rename(stranger, board.id, 'Name').expect(404, foreign.body as object);
  await archive(admin, board.id, true).expect(200);
  await rename(admin, board.id, 'Name').expect(409, /ARCHIVED/);
  await rename(member, board.id, 'Name').expect(403);
  await archive(observer, board.id, false).expect(403);
  await kanban(observer, board.id).expect(409, /ARCHIVED/);
  await kanban(stranger, board.id).expect(404, foreign.body as object);
  await pool.query(
    'DELETE FROM public.miembros_tablero WHERE id_tablero = $1 AND id_usuario = $2',
    [board.id, observer.id],
  );
  await kanban(observer, board.id).expect(404, foreign.body as object);
});

async function populatedBoard() {
  const board = await newBoard('Populated Kanban');
  const memberId = await addMember(board.id, member, 'MIEMBRO');
  const observerId = await addMember(board.id, observer, 'OBSERVADOR');
  const [work, empty, unlimited, archivedList, card, second, tail] = Array.from(
    { length: 7 },
    () => randomUUID(),
  );
  const labels = Array.from({ length: 3 }, () => randomUUID()).sort();
  await pool.query(
    `INSERT INTO public.listas (id_lista, id_tablero, nombre, posicion, categoria, limite_wip, archivada) VALUES
       ($2,$1,'Work',0,'IN_PROGRESS',1,false), ($3,$1,'Empty',1,'TODO',2,false),
       ($4,$1,'Unlimited',2,NULL,NULL,false), ($5,$1,'Archived',3,'DONE',NULL,true)`,
    [board.id, work, empty, unlimited, archivedList],
  );
  await pool.query(
    `INSERT INTO public.tarjetas (id_tarjeta,id_tablero,id_lista,titulo,posicion,archivada,eliminada_en,fecha_vencimiento,prioridad,descripcion) VALUES
       ($4,$1,$2,'First work card',0,false,NULL,'2028-02-29','ALTA','Descripción'),
       ($5,$1,$2,'Second work card',4,false,NULL,NULL,'BAJA',NULL),
       ($6,$1,$3,'Tail',0,false,NULL,NULL,NULL,NULL),
       (gen_random_uuid(),$1,$2,'Archived card',2,true,NULL,NULL,NULL,NULL),
       (gen_random_uuid(),$1,$2,'Removed card',0,false,now(),NULL,NULL,NULL),
       (gen_random_uuid(),$1,$7,'Card in archived list',0,false,NULL,NULL,NULL,NULL)`,
    [board.id, work, unlimited, card, second, tail, archivedList],
  );
  await pool.query(
    "INSERT INTO public.etiquetas (id_etiqueta,id_tablero,nombre,color) VALUES ($2,$1,'One','#01a2f3'),($3,$1,'Two','#abcdef'),($4,$1,'Unused','#ffffff')",
    [board.id, ...labels],
  );
  await pool.query(
    'INSERT INTO public.tarjetas_etiquetas (id_tablero,id_tarjeta,id_etiqueta) VALUES ($1,$2,$4),($1,$2,$3)',
    [board.id, card, ...labels.slice(0, 2)],
  );
  await pool.query(
    'INSERT INTO public.asignaciones (id_tablero,id_tarjeta,id_miembro) VALUES ($1,$2,$3),($1,$2,$4)',
    [board.id, card, memberId, observerId],
  );
  return {
    board,
    work,
    empty,
    unlimited,
    card,
    second,
    tail,
    labels,
    assignees: [memberId, observerId].sort(),
  };
}

it('projects ordered Kanban without private Person fields or duplicated selectors', async () => {
  const f = await populatedBoard();
  const { body } = await kanban(observer, f.board.id).expect(200);
  const result = body as Kanban;
  expect(result.board).toEqual({ ...f.board, role: 'OBSERVADOR' });
  expect(result.lists.map(({ id }) => id)).toEqual([
    f.work,
    f.empty,
    f.unlimited,
  ]);
  expect(result.lists[0]).toEqual({
    id: f.work,
    boardId: f.board.id,
    name: 'Work',
    position: 0,
    archived: false,
    wipLimit: 1,
    category: 'IN_PROGRESS',
  });
  expect(result.cards.map(({ id }) => id)).toEqual([f.card, f.second, f.tail]);
  const rev = createHash('sha256')
    .update(
      JSON.stringify([
        f.card,
        f.assignees,
        f.labels.slice(0, 2),
        '2028-02-29',
        'Alta',
      ]),
    )
    .digest('hex');
  expect(result.cards[0]).toEqual({
    id: f.card,
    listId: f.work,
    title: 'First work card',
    position: 0,
    archived: false,
    description: 'Descripción',
    createdAt: expect.any(String),
    updatedAt: expect.any(String),
    dueAt: '2028-02-29T00:00:00.000Z',
    priority: 'Alta',
    assigneeIds: f.assignees,
    labelIds: f.labels.slice(0, 2),
    selectorsVersion: rev,
  });
  expect(result.cards[1]).toMatchObject({
    description: null,
    dueAt: null,
    priority: 'Baja',
    assigneeIds: [],
    labelIds: [],
  });
  expect(result.people.map((person) => person.id).slice(0, 2)).toEqual(
    f.assignees,
  );
  expect(result.people.map((person) => person.userId)).toEqual(
    expect.arrayContaining([admin.id, observer.id, member.id]),
  );
  for (const person of result.people)
    expect(Object.keys(person).sort()).toEqual(['id', 'name', 'userId']);
  expect(result.labels.map(({ id, color }) => [id, color])).toEqual(
    f.labels.map((id, i) => [id, ['#01A2F3', '#ABCDEF', '#FFFFFF'][i]]),
  );
  expect(result.wip).toEqual([
    { listId: f.work, limit: 1, activeCount: 2, available: 0, full: true },
    { listId: f.empty, limit: 2, activeCount: 0, available: 2, full: false },
    {
      listId: f.unlimited,
      limit: null,
      activeCount: 1,
      available: null,
      full: false,
    },
  ]);
});

it('serializes concurrent archive, preserves all descendants and restores even over WIP', async () => {
  const { board } = await populatedBoard();
  const descendants = async () => {
    const { rows } = await pool.query(
      `SELECT 'listas' AS kind, to_jsonb(l) AS data FROM public.listas l WHERE id_tablero = $1
       UNION ALL SELECT 'tarjetas', to_jsonb(t) FROM public.tarjetas t WHERE id_tablero = $1
       UNION ALL SELECT 'membresias', to_jsonb(m) FROM public.miembros_tablero m WHERE id_tablero = $1
       UNION ALL SELECT 'etiquetas', to_jsonb(e) FROM public.etiquetas e WHERE id_tablero = $1
       UNION ALL SELECT 'asignaciones', to_jsonb(a) FROM public.asignaciones a WHERE id_tablero = $1
       UNION ALL SELECT 'vinculos', to_jsonb(v) FROM public.tarjetas_etiquetas v WHERE id_tablero = $1 ORDER BY 1, 2`,
      [board.id],
    );
    return rows as unknown[];
  };
  const before = await descendants();
  const answers = await Promise.all([
    archive(admin, board.id, true),
    archive(admin, board.id, true),
  ]);
  expect(answers.map((entry) => entry.status).sort((a, b) => a - b)).toEqual([
    200, 409,
  ]);
  expect(answers.find((entry) => entry.status === 409)?.body).toMatchObject({
    code: 'ALREADY_IN_STATE',
  });
  await kanban(admin, board.id).expect(409, /ARCHIVED/);
  await archive(admin, board.id, false).expect(200, board);
  await archive(admin, board.id, false).expect(409, /ALREADY_IN_STATE/);
  const { body } = await kanban(admin, board.id).expect(200);
  expect((body as Kanban).wip[0]).toMatchObject({
    limit: 1,
    activeCount: 2,
    full: true,
  });
  expect(await descendants()).toEqual(before);
  expect((await eventLog(board.id)).map((row) => row.accion)).toEqual([
    'BOARD_CREATED',
    'BOARD_ARCHIVED',
    'BOARD_RESTORED',
  ]);
});

it('rechecks membership after acquiring the board lock', async () => {
  const board = await newBoard('Changing membership');
  await addMember(board.id, member, 'ADMIN');
  const blocker = await pool.connect();
  let pending: Promise<request.Response> | undefined;
  try {
    await blocker.query('BEGIN');
    await blocker.query(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
      [board.id],
    );
    pending = rename(member, board.id, 'Must not pass').then(
      (response) => response,
    );
    await vi.waitFor(async () => {
      const {
        rows: [row],
      } = await pool.query<{ waiting: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE wait_event_type = 'Lock'
          AND query = 'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE') AS waiting`,
      );
      expect(row.waiting).toBe(true);
    });
    await blocker.query(
      'DELETE FROM public.miembros_tablero WHERE id_tablero = $1 AND id_usuario = $2',
      [board.id, member.id],
    );
    await blocker.query('COMMIT');
    expect((await pending).status).toBe(404);
    expect(await eventLog(board.id)).toHaveLength(1);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
    await pending;
  }
});

it('uses one read-only snapshot despite an intervening committed write', async () => {
  const { board } = await populatedBoard();
  const projection = app.get(KanbanProjection);
  const original = projection.lists.bind(projection);
  const spy = vi
    .spyOn(projection, 'lists')
    .mockImplementationOnce(async (client, boardId) => {
      const lists = await original(client, boardId);
      const {
        rows: [isolation],
      } = await client.query(
        "SELECT current_setting('transaction_isolation') AS isolation, current_setting('transaction_read_only') AS read_only",
      );
      expect(isolation).toEqual({
        isolation: 'repeatable read',
        read_only: 'on',
      });
      const writer = await pool.connect();
      try {
        await writer.query('BEGIN');
        const {
          rows: [list],
        } = await writer.query<{ id_lista: string }>(
          "INSERT INTO public.listas (id_tablero,nombre,posicion) VALUES ($1,'New list',10) RETURNING id_lista",
          [boardId],
        );
        await writer.query(
          "INSERT INTO public.tarjetas (id_tablero,id_lista,titulo,posicion) VALUES ($1,$2,'New card',0)",
          [boardId, list.id_lista],
        );
        await writer.query('COMMIT');
      } finally {
        await writer.query('ROLLBACK');
        writer.release();
      }
      return lists;
    });
  try {
    const first = (await kanban(admin, board.id).expect(200)).body as Kanban;
    expect(first.lists).toHaveLength(3);
    expect(first.cards).toHaveLength(3);
    expect(first.wip).toHaveLength(3);
    const second = (await kanban(admin, board.id).expect(200)).body as Kanban;
    expect(second.lists).toHaveLength(4);
    expect(second.cards).toHaveLength(4);
    expect(second.wip.at(-1)).toMatchObject({ activeCount: 1 });
  } finally {
    spy.mockRestore();
  }
});

it('finishes an authorized write before concurrent logout revokes its session', async () => {
  const board = await newBoard('Logout during write');
  const actor = await signIn('kan39-admin@example.org');
  const blocker = await pool.connect();
  let writing: Promise<request.Response> | undefined;
  let loggingOut: Promise<request.Response> | undefined;

  async function waitForBlockedQuery(sql: string) {
    await vi.waitFor(async () => {
      await blocker.query('SELECT pg_stat_clear_snapshot()');
      const {
        rows: [row],
      } = await blocker.query<{ waiting: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query = $1) AS waiting",
        [sql],
      );
      expect(row.waiting).toBe(true);
    });
  }

  try {
    await blocker.query('BEGIN');
    await blocker.query(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
      [board.id],
    );
    writing = rename(actor, board.id, 'Write before revocation').then(
      (response) => response,
    );
    await waitForBlockedQuery(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
    );
    loggingOut = http()
      .post('/api/v1/auth/logout')
      .set('Authorization', bearer(actor))
      .then((response) => response);
    await waitForBlockedQuery(
      'SELECT s.expira_en, s.revocada_en FROM public.sesiones s JOIN public.usuarios u USING (id_usuario) WHERE s.id_sesion = $1 AND s.id_usuario = $2 FOR UPDATE OF s',
    );
    await blocker.query('COMMIT');

    expect((await writing).status).toBe(200);
    expect((await loggingOut).status).toBe(204);
    await rename(actor, board.id, 'Revoked').expect(401);
    expect((await eventLog(board.id)).map(({ accion }) => accion)).toEqual([
      'BOARD_CREATED',
      'BOARD_RENAMED',
    ]);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
    await Promise.allSettled([writing, loggingOut]);
  }
});
