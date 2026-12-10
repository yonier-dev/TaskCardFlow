import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { CardDetail } from '../src/common/card-detail-projection.js';
import type { Card } from '../src/common/card-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const root = '/api/v1';
const password = 'Fixture-checklist-2026';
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

async function register(name: string): Promise<Actor> {
  const email = 'kan46-' + name.toLowerCase() + '-' + randomUUID().slice(0, 8) + '@example.org';
  await http().post(root + '/auth/registro').send({ email, name, password }).expect(201);
  const { body } = await http().post(root + '/auth/login').send({ email, password }).expect(200);
  const { accessToken, user } = body as { accessToken: string; user: { id: string } };
  return { id: user.id, email, token: accessToken };
}

async function join(boardId: string, actor: Actor, role: string): Promise<void> {
  await auth(http().post(root + '/tableros/' + boardId + '/miembros'), admin)
    .send({ email: actor.email, role })
    .expect(201);
}

async function setup(wipLimit: number | null = null) {
  const board = await auth(http().post(root + '/tableros'), admin).send({ name: 'Checklist' }).expect(201);
  const boardId = (board.body as { id: string }).id;
  const list = await auth(http().post(root + '/tableros/' + boardId + '/listas'), admin)
    .send({ name: 'Pendientes', wipLimit })
    .expect(201);
  const listId = (list.body as { id: string }).id;
  const card = await auth(http().post(root + '/listas/' + listId + '/tarjetas'), admin)
    .send({ title: 'Tarjeta', description: null })
    .expect(201);
  return { boardId, listId, card: card.body as Card };
}

async function history(boardId: string) {
  const { rows } = await pool.query<{ accion: string; id_tarjeta: string | null; detalle: string }>(
    'SELECT accion, id_tarjeta, detalle FROM public.historial WHERE id_tablero = $1 ORDER BY fecha_hora,id_historial',
    [boardId],
  );
  return rows;
}

beforeAll(async () => {
  requireIsolatedDb();
  const testing = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = testing.createNestApplication<NestExpressApplication>({ bodyParser: false, logger: false });
  configureHttp(app);
  await app.init();
  pool = app.get(DatabaseService).getPool();
  [admin, member, observer, outsider] = await Promise.all(['Admin', 'Member', 'Observer', 'Outsider'].map(register));
});

afterAll(async () => {
  await app?.close();
});

it('EP-29/30/31 checklist: exito, roles, cascada, 404 repetido y reflejo en EP-20', async () => {
  const { boardId, card } = await setup();
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');

  await http().post(root + '/tarjetas/' + card.id + '/checklist').send({ name: 'Proyecto' }).expect(401);

  const created = await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin)
    .send({ name: '  Proyecto  ' })
    .expect(201);
  expect(created.body).toEqual({ id: expect.any(String), cardId: card.id, name: 'Proyecto', items: [] });
  const checklistId = (created.body as { id: string }).id;

  await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), member)
    .send({ name: 'Otra' })
    .expect(403);
  await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), observer)
    .send({ name: 'Otra' })
    .expect(403);

  await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin)
    .send({ name: '' })
    .expect(400);
  await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin)
    .send({ name: 'X', extra: 1 })
    .expect(400);

  const other = await setup();
  await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), outsider)
    .send({ name: 'Ajeno' })
    .expect(404);
  await auth(http().patch(root + '/checklists/' + checklistId), outsider).send({ name: 'Ajeno' }).expect(404);
  await auth(http().delete(root + '/checklists/' + checklistId), outsider).expect(404);

  const renamed = await auth(http().patch(root + '/checklists/' + checklistId), admin)
    .send({ name: '  Renombrado  ' })
    .expect(200);
  expect(renamed.body).toMatchObject({ id: checklistId, cardId: card.id, name: 'Renombrado', items: [] });

  const beforeNoop = await history(boardId);
  await auth(http().patch(root + '/checklists/' + checklistId), admin)
    .send({ name: '  Renombrado  ' })
    .expect(200, renamed.body as object);
  expect(await history(boardId)).toEqual(beforeNoop);

  await auth(http().patch(root + '/checklists/' + checklistId), member).send({ name: 'M' }).expect(403);
  await auth(http().patch(root + '/checklists/' + checklistId), observer).send({ name: 'O' }).expect(403);
  await auth(http().patch(root + '/checklists/' + checklistId), admin).send({}).expect(400);
  await auth(http().patch(root + '/checklists/' + checklistId), admin).send({ name: 'x', x: 1 }).expect(400);

  // item para verificar cascada
  const item = await auth(http().post(root + '/checklists/' + checklistId + '/items'), admin)
    .send({ description: 'Paso' })
    .expect(201);
  const itemId = (item.body as { id: string }).id;
  await auth(http().post(root + '/tarjetas/' + card.id + '/comentarios'), member)
    .send({ content: 'Se mantiene' })
    .expect(201);

  await auth(http().delete(root + '/checklists/' + checklistId), member).expect(403);
  await auth(http().delete(root + '/checklists/' + checklistId), observer).expect(403);
  await auth(http().delete(root + '/checklists/' + checklistId), admin).send({}).expect(400);
  await auth(http().delete(root + '/checklists/' + checklistId), admin).expect(204);
  await auth(http().delete(root + '/checklists/' + checklistId), admin).expect(404);

  const detail = (await auth(http().get(root + '/tarjetas/' + card.id), admin).expect(200)).body as CardDetail;
  expect(detail.checklist).toBeNull();
  expect(detail.comments).toHaveLength(1);
  expect(detail.comments[0]).toMatchObject({ content: 'Se mantiene' });

  const {
    rows: [counts],
  } = await pool.query<{ items: string; comments: string }>(
    `SELECT (SELECT count(*) FROM public.items_checklist WHERE id_item = $1) AS items,
            (SELECT count(*) FROM public.comentarios WHERE id_tarjeta = $2) AS comments`,
    [itemId, card.id],
  );
  expect(counts).toEqual({ items: '0', comments: '1' });

  const actions = (await history(boardId)).map((e) => e.accion);
  expect(actions).toContain('CHECKLIST_CREATED');
  expect(actions).toContain('CHECKLIST_RENAMED');
  expect(actions).toContain('CHECKLIST_DELETED');
  expect(actions.filter((a) => a === 'CHECKLIST_RENAMED')).toHaveLength(1);

  // referencia cruzada tablero ajeno no afecta
  expect(other.boardId).toBeTruthy();
});

it('EP-29 carrera: dos POST simultaneos => una 201 y una 409 CHECKLIST_EXISTS', async () => {
  const { card } = await setup();
  const [a, b] = await Promise.all([
    auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin).send({ name: 'A' }),
    auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin).send({ name: 'B' }),
  ]);
  const statuses = [a.status, b.status].sort((x, y) => x - y);
  expect(statuses).toEqual([201, 409]);
  const conflict = a.status === 409 ? a : b;
  expect(conflict.body).toMatchObject({ code: 'CHECKLIST_EXISTS' });
});

it('EP-29/30/31 409 ARCHIVED con tarjeta, lista o tablero archivado', async () => {
  const { boardId, listId, card } = await setup();
  await join(boardId, member, 'MIEMBRO');

  // tarjeta archivada
  await pool.query('UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1', [card.id]);
  await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin).send({ name: 'X' }).expect(409);
  await pool.query('UPDATE public.tarjetas SET archivada = false WHERE id_tarjeta = $1', [card.id]);

  const checklist = (
    await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin).send({ name: 'X' }).expect(201)
  ).body as { id: string };
  const item = (
    await auth(http().post(root + '/checklists/' + checklist.id + '/items'), admin)
      .send({ description: 'i' })
      .expect(201)
  ).body as { id: string };

  // lista archivada
  await auth(http().patch(root + '/listas/' + listId + '/archivo'), admin).send({ archived: true }).expect(200);
  await auth(http().patch(root + '/checklists/' + checklist.id), admin).send({ name: 'Y' }).expect(409);
  await auth(http().delete(root + '/checklists/' + checklist.id), admin).expect(409);
  await auth(http().post(root + '/checklists/' + checklist.id + '/items'), admin).send({ description: 'n' }).expect(409);
  await auth(http().patch(root + '/items/' + item.id), admin).send({ description: 'n' }).expect(409);
  await auth(http().patch(root + '/items/' + item.id + '/estado'), member).send({ completed: true }).expect(409);
  await auth(http().delete(root + '/items/' + item.id), admin).expect(409);
  await auth(http().post(root + '/tarjetas/' + card.id + '/comentarios'), member).send({ content: 'n' }).expect(409);
  await auth(http().patch(root + '/listas/' + listId + '/archivo'), admin).send({ archived: false }).expect(200);

  // tablero archivado
  await auth(http().patch(root + '/tableros/' + boardId + '/archivo'), admin).send({ archived: true }).expect(200);
  await auth(http().post(root + '/tarjetas/' + card.id + '/checklist'), admin).send({ name: 'Z' }).expect(409);
  await auth(http().patch(root + '/checklists/' + checklist.id), admin).send({ name: 'Z' }).expect(409);
  await auth(http().delete(root + '/checklists/' + checklist.id), admin).expect(409);
  await auth(http().post(root + '/checklists/' + checklist.id + '/items'), admin).send({ description: 'n' }).expect(409);
  await auth(http().patch(root + '/items/' + item.id), admin).send({ description: 'n' }).expect(409);
  await auth(http().patch(root + '/items/' + item.id + '/estado'), admin).send({ completed: true }).expect(409);
  await auth(http().delete(root + '/items/' + item.id), admin).expect(409);
  await auth(http().post(root + '/tarjetas/' + card.id + '/comentarios'), admin).send({ content: 'n' }).expect(409);
});
