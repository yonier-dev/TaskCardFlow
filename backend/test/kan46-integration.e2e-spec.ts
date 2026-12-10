import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { BoardEvents } from '../src/common/board-events.js';
import type { CardDetail } from '../src/common/card-detail-projection.js';
import type { Card } from '../src/common/card-projection.js';
import { ChecklistsRepository } from '../src/checklists/checklists.repository.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const root = '/api/v1';
const password = 'Fixture-items-2026';
interface Actor {
  id: string;
  email: string;
  token: string;
}
let app: NestExpressApplication;
let pool: Pool;
let admin: Actor;
let member: Actor;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}
function auth(req: request.Test, actor: Actor) {
  return req.set('Authorization', 'Bearer ' + actor.token);
}

async function register(name: string): Promise<Actor> {
  const email =
    'kan46i-' +
    name.toLowerCase() +
    '-' +
    randomUUID().slice(0, 8) +
    '@example.org';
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

async function setup() {
  const board = await auth(http().post(root + '/tableros'), admin)
    .send({ name: 'Items' })
    .expect(201);
  const boardId = (board.body as { id: string }).id;
  const list = await auth(
    http().post(root + '/tableros/' + boardId + '/listas'),
    admin,
  )
    .send({ name: 'Pendientes', wipLimit: null })
    .expect(201);
  const listId = (list.body as { id: string }).id;
  const card = await auth(
    http().post(root + '/listas/' + listId + '/tarjetas'),
    admin,
  )
    .send({ title: 'Tarjeta', description: null })
    .expect(201);
  const checklist = await auth(
    http().post(root + '/tarjetas/' + (card.body as Card).id + '/checklist'),
    admin,
  )
    .send({ name: 'Checklist' })
    .expect(201);
  return {
    boardId,
    listId,
    cardId: (card.body as Card).id,
    checklistId: (checklist.body as { id: string }).id,
  };
}

async function history(boardId: string) {
  const { rows } = await pool.query<{
    accion: string;
    id_tarjeta: string | null;
    detalle: string;
  }>(
    'SELECT accion, id_tarjeta, detalle FROM public.historial WHERE id_tablero = $1 ORDER BY fecha_hora,id_historial',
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
  await app.listen(0, '127.0.0.1');
  pool = app.get(DatabaseService).getPool();
  [admin, member] = await Promise.all(
    ['Admin', 'Member'].map(register),
  );
});

afterAll(async () => {
  await app?.close();
});

it('serializes item inserts and a rename racing checklist deletion', async () => {
  const f = await setup();
  const add = (description: string) =>
    auth(
      http().post(root + '/checklists/' + f.checklistId + '/items'),
      admin,
    ).send({ description });
  await Promise.all([add('Primero').expect(201), add('Segundo').expect(201)]);
  const { rows } = await pool.query(
    'SELECT posicion, completado FROM public.items_checklist WHERE id_checklist=$1 ORDER BY posicion',
    [f.checklistId],
  );
  expect(rows).toEqual([
    { posicion: 0, completado: false },
    { posicion: 1, completado: false },
  ]);
  const path = root + '/checklists/' + f.checklistId;
  const before = await history(f.boardId);
  const [remove, rename] = await Promise.all([
    auth(http().delete(path), admin),
    auth(http().patch(path), admin).send({ name: 'Paralelo' }),
  ]);
  expect(remove.status).toBe(204);
  expect([200, 404]).toContain(rename.status);
  const detail = (
    await auth(http().get(root + '/tarjetas/' + f.cardId), admin).expect(200)
  ).body as CardDetail;
  expect(detail.checklist).toBe(null);
  expect((await history(f.boardId)).length - before.length).toBe(
    rename.status === 200 ? 2 : 1,
  );
});

it('rolls back both item and comment when history fails', async () => {
  const f = await setup();
  const writer = app.get(BoardEvents);
  const append = vi
    .spyOn(writer, 'append')
    .mockImplementation(async (client) => {
      await client.query('SELECT 1 / 0');
    });
  const get = () =>
    auth(http().get(root + '/tarjetas/' + f.cardId), admin).expect(200);
  try {
    const before = await get();
    const events = await history(f.boardId);
    await auth(
      http().post(root + '/checklists/' + f.checklistId + '/items'),
      admin,
    )
      .send({ description: 'Revertido' })
      .expect(500);
    await auth(
      http().post(root + '/tarjetas/' + f.cardId + '/comentarios'),
      admin,
    )
      .send({ content: 'Revertido' })
      .expect(500);
    const after = await get();
    expect(after.body).toEqual(before.body);
    expect(await history(f.boardId)).toEqual(events);
  } finally {
    append.mockRestore();
  }
});

async function auditFixture() {
  const f = await setup();
  const { body: secondCard } = await auth(
    http().post(root + '/listas/' + f.listId + '/tarjetas'),
    admin,
  )
    .send({ title: 'Sin checklist', description: null })
    .expect(201);
  const { body: item } = await auth(
    http().post(root + '/checklists/' + f.checklistId + '/items'),
    admin,
  )
    .send({ description: 'Original' })
    .expect(201);
  return {
    ...f,
    emptyCardId: (secondCard as Card).id,
    itemId: (item as { id: string }).id,
  };
}

type Fixture = Awaited<ReturnType<typeof auditFixture>>;
type Write = {
  ep: number;
  method: 'POST' | 'PATCH' | 'DELETE';
  path: (fixture: Fixture) => string;
  body?: object;
  status: number;
  action: string;
};
const jsonWrites: Write[] = [
  {
    ep: 29,
    method: 'POST',
    path: (f) => '/tarjetas/' + f.emptyCardId + '/checklist',
    body: { name: 'Café' },
    status: 201,
    action: 'CHECKLIST_CREATED',
  },
  {
    ep: 30,
    method: 'PATCH',
    path: (f) => '/checklists/' + f.checklistId,
    body: { name: 'Café' },
    status: 200,
    action: 'CHECKLIST_RENAMED',
  },
  {
    ep: 32,
    method: 'POST',
    path: (f) => '/checklists/' + f.checklistId + '/items',
    body: { description: 'Café' },
    status: 201,
    action: 'ITEM_CREATED',
  },
  {
    ep: 33,
    method: 'PATCH',
    path: (f) => '/items/' + f.itemId,
    body: { description: 'Café' },
    status: 200,
    action: 'ITEM_UPDATED',
  },
  {
    ep: 34,
    method: 'PATCH',
    path: (f) => '/items/' + f.itemId + '/estado',
    body: { completed: true },
    status: 200,
    action: 'ITEM_COMPLETED',
  },
  {
    ep: 36,
    method: 'POST',
    path: (f) => '/tarjetas/' + f.cardId + '/comentarios',
    body: { content: 'Café' },
    status: 201,
    action: 'COMMENT_CREATED',
  },
];

async function auditSnapshot(f: Fixture) {
  const {
    rows: [snapshot],
  } = await pool.query(
    `WITH cards AS (SELECT * FROM public.tarjetas WHERE id_tablero = $1),
          lists AS (SELECT k.* FROM public.checklists k JOIN cards c USING (id_tarjeta))
     SELECT
       (SELECT jsonb_agg(to_jsonb(c) ORDER BY id_tarjeta) FROM cards c) AS cards,
       (SELECT jsonb_agg(to_jsonb(k) ORDER BY id_checklist) FROM lists k) AS checklists,
       (SELECT jsonb_agg(to_jsonb(i) ORDER BY id_item) FROM public.items_checklist i JOIN lists k USING (id_checklist)) AS items,
       (SELECT jsonb_agg(to_jsonb(o) ORDER BY id_comentario) FROM public.comentarios o JOIN cards c USING (id_tarjeta)) AS comments,
       (SELECT jsonb_agg(to_jsonb(h) ORDER BY id_historial) FROM public.historial h WHERE id_tablero = $1) AS history`,
    [f.boardId],
  );
  return snapshot as Record<string, unknown>;
}

async function send(
  write: Write,
  f: Fixture,
  options: {
    query?: boolean;
    token?: string;
    body?: BodyInit;
    contentType?: string;
    encoding?: string;
  } = {},
) {
  const headers = new Headers();
  if (options.token !== '')
    headers.set('Authorization', 'Bearer ' + (options.token ?? admin.token));
  if (write.body)
    headers.set('Content-Type', options.contentType ?? 'application/json');
  if (options.encoding) headers.set('Content-Encoding', options.encoding);
  return fetch(
    (await app.getUrl()) +
      root +
      write.path(f) +
      (options.query ? '?extra=1' : ''),
    {
      method: write.method,
      headers,
      body: options.body ?? (write.body && JSON.stringify(write.body)),
    },
  );
}

it.each(jsonWrites)(
  'EP-$ep enforces JSON media, encoding and size without side effects',
  async (write) => {
    const f = await auditFixture();
    const json = JSON.stringify(write.body);
    const cases: {
      contentType?: string;
      encoding?: string;
      body: BodyInit;
      status: number;
      code: string;
    }[] = [
      {
        contentType: 'text/plain',
        body: json,
        status: 415,
        code: 'UNSUPPORTED_MEDIA_TYPE',
      },
      {
        contentType: 'application/json; charset=utf-16le',
        body: Buffer.from(json, 'utf16le'),
        status: 415,
        code: 'UNSUPPORTED_MEDIA_TYPE',
      },
      {
        contentType: 'application/json; charset=iso-8859-1',
        body: json,
        status: 415,
        code: 'UNSUPPORTED_MEDIA_TYPE',
      },
      {
        encoding: 'gzip',
        body: gzipSync(json),
        status: 415,
        code: 'UNSUPPORTED_MEDIA_TYPE',
      },
      { body: json.slice(0, -1), status: 400, code: 'VALIDATION_ERROR' },
      {
        body: Buffer.concat([
          Buffer.from(
            '{' + JSON.stringify(Object.keys(write.body ?? {})[0]) + ':"',
          ),
          Buffer.from([0xc3, 0x28]),
          Buffer.from('",' + json.slice(1)),
        ]),
        status: 400,
        code: 'VALIDATION_ERROR',
      },
      {
        body: json + ' '.repeat(256 * 1024 + 1 - Buffer.byteLength(json)),
        status: 413,
        code: 'BODY_TOO_LARGE',
      },
    ];
    const snapshot = await auditSnapshot(f);
    for (const entry of cases) {
      const response = await send(write, f, entry);
      expect(response.status).toBe(entry.status);
      expect(await response.json()).toMatchObject({
        code: entry.code,
        message: expect.any(String),
      });
      expect(await auditSnapshot(f)).toEqual(snapshot);
    }
    const boundary = json + ' '.repeat(256 * 1024 - Buffer.byteLength(json));
    const response = await send(write, f, {
      contentType: 'application/json; charset=UTF-8',
      body: boundary,
    });
    expect(response.status).toBe(write.status);
    expect(await history(f.boardId)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ accion: write.action }),
      ]),
    );
  },
);

it.each([
  ...jsonWrites,
  {
    ep: 31,
    method: 'DELETE',
    path: (f: Fixture) => '/checklists/' + f.checklistId,
    status: 204,
    action: 'CHECKLIST_DELETED',
  },
  {
    ep: 35,
    method: 'DELETE',
    path: (f: Fixture) => '/items/' + f.itemId,
    status: 204,
    action: 'ITEM_DELETED',
  },
] satisfies Write[])(
  'EP-$ep preserves query precedence and appears in EP-37',
  async (write) => {
    const f = await auditFixture();
    await join(f.boardId, member, 'MIEMBRO');
    const before = await auditSnapshot(f);

    for (const token of ['', 'invalid-token']) {
      const response = await send(write, f, { query: true, token });
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ code: 'UNAUTHENTICATED' });
    }
    const query = await send(write, f, { query: true });
    expect(query.status).toBe(400);
    expect(await query.json()).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(await auditSnapshot(f)).toEqual(before);

    const response = await send(write, f);
    expect(response.status).toBe(write.status);
    if (write.status === 204) expect(await response.text()).toBe('');

    const path = root + '/tableros/' + f.boardId + '/historial';
    const { body } = await auth(http().get(path), admin).expect(200);
    expect((body as unknown[])[0]).toEqual({
      id: expect.any(String),
      boardId: f.boardId,
      cardId: write.ep === 29 ? f.emptyCardId : f.cardId,
      action: write.action,
      actorId: admin.id,
      actorName: 'Admin',
      detail: expect.any(String),
      createdAt: expect.any(String),
    });
    expect((body as { detail: string }[])[0].detail).not.toMatch(
      /Café|@example\.org/,
    );
    await auth(http().get(path), member).expect(403);
    if (write.ep === 34) {
      const reopen = await send(write, f, {
        body: JSON.stringify({ completed: false }),
      });
      expect(reopen.status).toBe(200);
      expect(await reopen.json()).toMatchObject({ completed: false });
      const refreshed = await auth(http().get(path), admin).expect(200);
      expect((refreshed.body as unknown[])[0]).toMatchObject({
        action: 'ITEM_REOPENED',
        boardId: f.boardId,
        cardId: f.cardId,
        actorId: admin.id,
      });
    }
  },
);

it('only translates the checklist-by-card unique constraint', async () => {
  const f = await auditFixture();
  const write = jsonWrites[0];
  const repo = app.get(ChecklistsRepository);
  const insert = vi.spyOn(repo, 'createChecklist');
  const snapshot = await auditSnapshot(f);
  try {
    insert.mockRejectedValueOnce(
      Object.assign(new Error('duplicate'), {
        code: '23505',
        constraint: 'checklists_id_tarjeta_key',
      }),
    );
    const duplicate = await send(write, f);
    expect(duplicate.status).toBe(409);
    expect(await duplicate.json()).toMatchObject({ code: 'CHECKLIST_EXISTS' });

    insert.mockRejectedValueOnce(
      Object.assign(new Error('duplicate'), {
        code: '23505',
        constraint: 'checklists_pkey',
      }),
    );
    const unexpected = await send(write, f);
    expect(unexpected.status).toBe(500);
    expect(await unexpected.json()).toMatchObject({ code: 'INTERNAL_ERROR' });
    expect(await auditSnapshot(f)).toEqual(snapshot);
  } finally {
    insert.mockRestore();
  }
});
it('revalidates membership after a board lock and denies expired or revoked sessions', async () => {
  const f = await setup();
  await join(f.boardId, member, 'MIEMBRO');
  const path = root + '/tarjetas/' + f.cardId + '/comentarios';
  const session = (
    await pool.query(
      'SELECT id_sesion FROM public.sesiones WHERE id_usuario=$1',
      [member.id],
    )
  ).rows[0].id_sesion;
  const before = await history(f.boardId);
  const blocker = await pool.connect();
  let pending: Promise<request.Response> | undefined;
  try {
    await blocker.query('BEGIN');
    await blocker.query(
      'SELECT id_tablero FROM public.tableros WHERE id_tablero=$1 FOR UPDATE',
      [f.boardId],
    );
    pending = auth(http().post(path), member)
      .send({ content: 'En espera' })
      .then((r) => r);
    const pid = (await blocker.query('SELECT pg_backend_pid() AS pid')).rows[0]
      .pid;
    let waiting = false;
    for (let attempt = 0; attempt < 100 && !waiting; attempt++) {
      await blocker.query('SELECT pg_stat_clear_snapshot()');
      waiting = (
        await blocker.query(
          "SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE $1=ANY(pg_blocking_pids(pid)) AND query='SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE') AS waiting",
          [pid],
        )
      ).rows[0].waiting;
      if (!waiting) await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(waiting).toBe(true);
    await blocker.query(
      "UPDATE public.miembros_tablero SET rol='OBSERVADOR' WHERE id_tablero=$1 AND id_usuario=$2",
      [f.boardId, member.id],
    );
    await blocker.query('COMMIT');
    expect((await pending).status).toBe(403);
  } finally {
    await blocker.query('ROLLBACK');
    blocker.release();
    await pending;
  }
  await pool.query(
    "UPDATE public.sesiones SET creada_en=clock_timestamp()-interval '2 hours', expira_en=clock_timestamp()-interval '1 hour' WHERE id_sesion=$1",
    [session],
  );
  await auth(http().post(path), member)
    .send({ content: 'Expirada' })
    .expect(401);
  const revoked = await register('Revoked');
  await auth(http().post(root + '/auth/logout'), revoked).expect(204);
  await auth(http().post(path), revoked)
    .send({ content: 'Revocada' })
    .expect(401);
  expect(await history(f.boardId)).toEqual(before);
});
