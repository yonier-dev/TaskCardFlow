import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { Kanban } from '../src/common/kanban-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import type { Metrics } from '../src/metrics/metrics.dto.js';
import { MetricsRepository } from '../src/metrics/metrics.repository.js';
import { requireIsolatedDb } from './require-isolated-db.js';

interface Actor {
  token: string;
  email: string;
}

const prefix = '/api/v1';
const empty = { total: 0, rows: [], completed: null, inProgress: null };
let app: NestExpressApplication;
let pool: Pool;
let admin: Actor;
let member: Actor;
let observer: Actor;
let outsider: Actor;
let revoked: Actor;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}

function auth(call: request.Test, actor = admin) {
  return call.set('Authorization', 'Bearer ' + actor.token);
}

function boardPath(boardId: string) {
  return prefix + '/tableros/' + boardId;
}

function metricsPath(boardId: string) {
  return boardPath(boardId) + '/metricas';
}

async function register(name: string): Promise<Actor> {
  const email = 'kan50-' + name.toLowerCase() + '@example.org';
  const password = 'fixture-metrics-2026';
  await http()
    .post(prefix + '/auth/registro')
    .send({ name, email, password })
    .expect(201);
  const { body } = await http()
    .post(prefix + '/auth/login')
    .send({ email, password })
    .expect(200);
  return { email, token: (body as { accessToken: string }).accessToken };
}

async function createBoard(actor = admin) {
  const { body } = await auth(http().post(prefix + '/tableros'), actor)
    .send({ name: 'Métricas' })
    .expect(201);
  return (body as { id: string }).id;
}

async function createList(boardId: string) {
  const { body } = await auth(http().post(boardPath(boardId) + '/listas'))
    .send({ name: 'Vacía', wipLimit: null })
    .expect(201);
  return (body as { id: string }).id;
}

async function createCard(listId: string, title: string, actor = admin) {
  const { body } = await auth(
    http().post(prefix + '/listas/' + listId + '/tarjetas'),
    actor,
  )
    .send({ title, description: null })
    .expect(201);
  return (body as { id: string }).id;
}

async function readMetrics(boardId: string) {
  const { body } = await auth(http().get(metricsPath(boardId)))
    .expect(200)
    .expect('Cache-Control', 'no-store');
  return body as Metrics;
}

async function persistedVersions(boardId: string) {
  const { rows } = await pool.query(
    `SELECT id_tablero AS id, xmin::text AS version FROM public.tableros WHERE id_tablero = $1
     UNION ALL SELECT id_lista, xmin::text FROM public.listas WHERE id_tablero = $1
     UNION ALL SELECT id_tarjeta, xmin::text FROM public.tarjetas WHERE id_tablero = $1
     UNION ALL SELECT id_historial, xmin::text FROM public.historial WHERE id_tablero = $1
     ORDER BY id`,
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
  [admin, member, observer, outsider, revoked] = await Promise.all(
    ['Admin', 'Member', 'Observer', 'Outsider', 'Revoked'].map(register),
  );
});

afterAll(async () => {
  await app?.close();
});

it('returns the exact DTO for a board without lists and with only empty lists', async () => {
  const boardId = await createBoard();
  expect(await readMetrics(boardId.toUpperCase())).toEqual(empty);
  const first = await createList(boardId);
  const second = await createList(boardId);
  expect(await readMetrics(boardId)).toEqual({
    ...empty,
    rows: [first, second].map((id) => ({
      id,
      name: 'Vacía',
      count: 0,
      relative: 0,
    })),
  });
});

it('enforces session, board membership, ADMIN, archive precedence and request validation', async () => {
  const boardId = await createBoard();
  const path = metricsPath(boardId);
  for (const [actor, role] of [
    [member, 'MIEMBRO'],
    [observer, 'OBSERVADOR'],
  ] as const) {
    await auth(http().post(boardPath(boardId) + '/miembros'))
      .send({ email: actor.email, role })
      .expect(201);
  }
  await http()
    .get(path)
    .expect(401, /UNAUTHENTICATED/);
  await http()
    .get(path)
    .set('Authorization', 'Bearer invalid')
    .expect(401, /UNAUTHENTICATED/);
  await auth(http().post(prefix + '/auth/logout'), revoked).expect(204);
  await auth(http().get(path), revoked).expect(401, /UNAUTHENTICATED/);
  await auth(http().get(path), member).expect(403, /FORBIDDEN/);
  await auth(http().get(path), observer).expect(403, /FORBIDDEN/);
  const absent = await auth(http().get(metricsPath(randomUUID()))).expect(404);
  const foreign = await auth(http().get(path), outsider).expect(404);
  expect(foreign.body).toEqual(absent.body);
  await auth(http().get(metricsPath('invalid'))).expect(400, /boardId/);
  await auth(http().get(path))
    .send({ extra: true })
    .expect(400, /VALIDATION_ERROR/);
  await auth(http().patch(boardPath(boardId) + '/archivo'))
    .send({ archived: true })
    .expect(200);
  await auth(http().get(path)).expect(409, /ARCHIVED/);
  await auth(http().get(path), member).expect(403, /FORBIDDEN/);
  await auth(http().get(path), observer).expect(403, /FORBIDDEN/);
  await auth(http().get(path), outsider).expect(404, /NOT_FOUND/);
});

it('counts the full ordered active set, isolates boards and recomputes on list restoration', async () => {
  const boardId = await createBoard();
  const foreignBoard = await createBoard(outsider);
  const [vacant, smaller, larger, archived] = Array.from({ length: 4 }, () =>
    randomUUID(),
  );
  const foreignList = randomUUID();
  await pool.query(
    `INSERT INTO public.listas (id_lista, id_tablero, nombre, posicion, archivada, categoria, limite_wip)
     VALUES ($1, $5, 'Archivada', 12, true, NULL, NULL),
            ($2, $5, 'Terminadas', 8, false, 'DONE', 20),
            ($3, $5, 'En curso', 4, false, 'IN_PROGRESS', 3),
            ($4, $5, 'Vacía', 1, false, NULL, NULL),
            ($6, $7, 'Ajena', 0, false, NULL, NULL)`,
    [archived, larger, smaller, vacant, boardId, foreignList, foreignBoard],
  );
  for (const [listId, titles] of [
    [smaller, ['Coincide con filtro', 'Segunda activa']],
    [larger, ['Primera', 'Segunda', 'Tercera']],
    [archived, ['Se incorpora al restaurar']],
  ] as const) {
    if (listId === archived) {
      await pool.query(
        'INSERT INTO public.tarjetas (id_tablero, id_lista, titulo, posicion) VALUES ($1, $2, $3, 0)',
        [boardId, listId, titles[0]],
      );
    } else {
      for (const title of titles) await createCard(listId, title);
    }
  }
  await createCard(foreignList, 'Otra tarjeta ajena', outsider);
  const retired = await createCard(larger, 'Retirada');
  const archivedCard = await createCard(larger, 'Archivada');
  await auth(http().delete(prefix + '/tarjetas/' + retired)).expect(204);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [archivedCard],
  );

  const state = await persistedVersions(boardId);
  const baseline: Metrics = {
    ...empty,
    total: 5,
    rows: [
      { id: vacant, name: 'Vacía', count: 0, relative: 0 },
      { id: smaller, name: 'En curso', count: 2, relative: 200 / 3 },
      { id: larger, name: 'Terminadas', count: 3, relative: 100 },
    ],
  };
  expect(await readMetrics(boardId)).toEqual(baseline);
  const kanban = (
    await auth(http().get(boardPath(boardId) + '/kanban')).expect(200)
  ).body as Kanban;
  const visible = kanban.cards.filter(({ title }) =>
    title.toLowerCase().includes('filtro'),
  );
  expect(visible).toHaveLength(1);
  expect(await readMetrics(boardId)).toEqual(baseline);
  await auth(http().get(metricsPath(boardId)))
    .query({ q: 'filtro' })
    .expect(400, /VALIDATION_ERROR/);
  expect(await persistedVersions(boardId)).toEqual(state);

  await auth(http().patch(prefix + '/listas/' + archived + '/archivo'))
    .send({ archived: false })
    .expect(200);
  expect(await readMetrics(boardId)).toEqual({
    ...baseline,
    total: 6,
    rows: [
      ...baseline.rows,
      { id: archived, name: 'Archivada', count: 1, relative: 100 / 3 },
    ],
  });
  await auth(http().patch(prefix + '/listas/' + larger + '/archivo'))
    .send({ archived: true })
    .expect(200);
  expect(await readMetrics(boardId)).toEqual({
    ...empty,
    total: 3,
    rows: [
      baseline.rows[0],
      { ...baseline.rows[1], relative: 100 },
      { id: archived, name: 'Archivada', count: 1, relative: 50 },
    ],
  });
});

it('keeps the authorization snapshot for metrics when a card is committed concurrently', async () => {
  const boardId = await createBoard();
  const listId = await createList(boardId);
  const repository = app.get(MetricsRepository);
  const counts = repository.counts.bind(repository);
  const intercept = vi
    .spyOn(repository, 'counts')
    .mockImplementationOnce(async (client, id) => {
      const {
        rows: [settings],
      } = await client.query(
        `SELECT current_setting('transaction_isolation') AS isolation,
              current_setting('transaction_read_only') AS read_only`,
      );
      expect(settings).toEqual({
        isolation: 'repeatable read',
        read_only: 'on',
      });
      await createCard(listId, 'Commit durante la lectura');
      return counts(client, id);
    });
  try {
    const row = { id: listId, name: 'Vacía', count: 0, relative: 0 };
    expect(await readMetrics(boardId)).toEqual({ ...empty, rows: [row] });
    expect(await readMetrics(boardId)).toEqual({
      ...empty,
      total: 1,
      rows: [{ ...row, count: 1, relative: 100 }],
    });
  } finally {
    intercept.mockRestore();
  }
});
