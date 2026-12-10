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
let observer: Actor;
let outsider: Actor;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}
function auth(req: request.Test, actor: Actor) {
  return req.set('Authorization', 'Bearer ' + actor.token);
}

async function register(name: string): Promise<Actor> {
  const email = 'kan46i-' + name.toLowerCase() + '-' + randomUUID().slice(0, 8) + '@example.org';
  await http().post(root + '/auth/registro').send({ email, name, password }).expect(201);
  const { body } = await http().post(root + '/auth/login').send({ email, password }).expect(200);
  const { accessToken, user } = body as { accessToken: string; user: { id: string } };
  return { id: user.id, email, token: accessToken };
}

async function join(boardId: string, actor: Actor, role: string): Promise<string> {
  const { body } = await auth(http().post(root + '/tableros/' + boardId + '/miembros'), admin)
    .send({ email: actor.email, role })
    .expect(201);
  return (body as { id: string }).id;
}

async function setup() {
  const board = await auth(http().post(root + '/tableros'), admin).send({ name: 'Items' }).expect(201);
  const boardId = (board.body as { id: string }).id;
  const list = await auth(http().post(root + '/tableros/' + boardId + '/listas'), admin)
    .send({ name: 'Pendientes', wipLimit: null })
    .expect(201);
  const listId = (list.body as { id: string }).id;
  const card = await auth(http().post(root + '/listas/' + listId + '/tarjetas'), admin)
    .send({ title: 'Tarjeta', description: null })
    .expect(201);
  const checklist = await auth(http().post(root + '/tarjetas/' + (card.body as Card).id + '/checklist'), admin)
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

it('EP-32/33/34/35 items: exito, orden, no-op, roles, 400/404/409', async () => {
  const { boardId, cardId, checklistId } = await setup();
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');

  await http().post(root + '/checklists/' + checklistId + '/items').send({ description: 'x' }).expect(401);

  const i1 = await auth(http().post(root + '/checklists/' + checklistId + '/items'), admin)
    .send({ description: '  Primero  ' })
    .expect(201);
  expect(i1.body).toEqual({ id: expect.any(String), checklistId, description: 'Primero', completed: false });
  const i2 = await auth(http().post(root + '/checklists/' + checklistId + '/items'), admin)
    .send({ description: 'Segundo' })
    .expect(201);
  const i3 = await auth(http().post(root + '/checklists/' + checklistId + '/items'), admin)
    .send({ description: 'Tercero' })
    .expect(201);
  const id1 = (i1.body as { id: string }).id;
  const id2 = (i2.body as { id: string }).id;
  const id3 = (i3.body as { id: string }).id;

  // orden por posicion/id
  const detail1 = (await auth(http().get(root + '/tarjetas/' + cardId), admin).expect(200)).body as CardDetail;
  expect(detail1.checklist?.items.map((i) => i.id)).toEqual([id1, id2, id3]);
  expect(detail1.checklist?.items.map((i) => i.completed)).toEqual([false, false, false]);

  // roles/validaciones create item
  await auth(http().post(root + '/checklists/' + checklistId + '/items'), member).send({ description: 'M' }).expect(403);
  await auth(http().post(root + '/checklists/' + checklistId + '/items'), observer).send({ description: 'O' }).expect(403);
  await auth(http().post(root + '/checklists/' + checklistId + '/items'), admin).send({ description: '   ' }).expect(400);
  await auth(http().post(root + '/checklists/' + checklistId + '/items'), admin).send({}).expect(400);
  await auth(http().post(root + '/checklists/' + checklistId + '/items'), admin).send({ description: 'x', extra: 1 }).expect(400);
  await auth(http().post(root + '/checklists/' + checklistId + '/items'), outsider).send({ description: 'x' }).expect(404);

  // EP-33 edit description only + no-op
  await auth(http().patch(root + '/items/' + id2), member).send({ description: 'No' }).expect(403);
  await auth(http().patch(root + '/items/' + id2), observer).send({ description: 'No' }).expect(403);
  await auth(http().patch(root + '/items/' + id2), admin).send({ description: 'No', completed: true }).expect(400);
  await auth(http().patch(root + '/items/' + id2), admin).send({ description: '  ' }).expect(400);
  const edited = await auth(http().patch(root + '/items/' + id2), admin)
    .send({ description: '  Segundo editado  ' })
    .expect(200);
  expect(edited.body).toEqual({ id: id2, checklistId, description: 'Segundo editado', completed: false });

  const beforeNoopEdit = await history(boardId);
  await auth(http().patch(root + '/items/' + id2), admin)
    .send({ description: '  Segundo editado  ' })
    .expect(200, edited.body as object);
  expect(await history(boardId)).toEqual(beforeNoopEdit);

  // EP-34 toggle state ADMIN/MIEMBRO, boolean estricto, no-op
  await auth(http().patch(root + '/items/' + id1 + '/estado'), observer).send({ completed: true }).expect(403);
  await auth(http().patch(root + '/items/' + id1 + '/estado'), admin).send({ completed: 'true' }).expect(400);
  await auth(http().patch(root + '/items/' + id1 + '/estado'), admin).send({}).expect(400);
  await auth(http().patch(root + '/items/' + id1 + '/estado'), admin).send({ completed: true, extra: 1 }).expect(400);

  const done = await auth(http().patch(root + '/items/' + id1 + '/estado'), member)
    .send({ completed: true })
    .expect(200);
  expect(done.body).toMatchObject({ id: id1, completed: true, description: 'Primero' });
  const reopened = await auth(http().patch(root + '/items/' + id1 + '/estado'), admin)
    .send({ completed: false })
    .expect(200);
  expect(reopened.body).toMatchObject({ id: id1, completed: false });

  const beforeNoopState = await history(boardId);
  await auth(http().patch(root + '/items/' + id1 + '/estado'), admin)
    .send({ completed: false })
    .expect(200, reopened.body as object);
  expect(await history(boardId)).toEqual(beforeNoopState);

  // EP-35 delete conserva orden relativo y 404 al repetir
  await auth(http().delete(root + '/items/' + id2), member).expect(403);
  await auth(http().delete(root + '/items/' + id2), observer).expect(403);
  await auth(http().delete(root + '/items/' + id2), admin).send({}).expect(400);
  await auth(http().delete(root + '/items/' + id2), admin).expect(204);
  await auth(http().delete(root + '/items/' + id2), admin).expect(404);
  await auth(http().patch(root + '/items/' + id2), admin).send({ description: 'x' }).expect(404);
  await auth(http().patch(root + '/items/' + id2 + '/estado'), admin).send({ completed: true }).expect(404);

  const detail2 = (await auth(http().get(root + '/tarjetas/' + cardId), admin).expect(200)).body as CardDetail;
  expect(detail2.checklist?.items.map((i) => ({ id: i.id, description: i.description, completed: i.completed }))).toEqual([
    { id: id1, description: 'Primero', completed: false },
    { id: id3, description: 'Tercero', completed: false },
  ]);

  const actions = (await history(boardId)).map((e) => e.accion);
  expect(actions.filter((a) => a === 'ITEM_CREATED')).toHaveLength(3);
  expect(actions.filter((a) => a === 'ITEM_UPDATED')).toHaveLength(1);
  expect(actions.filter((a) => a === 'ITEM_COMPLETED')).toHaveLength(1);
  expect(actions.filter((a) => a === 'ITEM_REOPENED')).toHaveLength(1);
  expect(actions.filter((a) => a === 'ITEM_DELETED')).toHaveLength(1);
});

it('EP-36 comments: exito, autor de sesion, roles, 400/401/403/404 y reflejo en EP-20', async () => {
  const { boardId, cardId } = await setup();
  const memberId = await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');

  await http().post(root + '/tarjetas/' + cardId + '/comentarios').send({ content: 'x' }).expect(401);
  await auth(http().post(root + '/tarjetas/' + cardId + '/comentarios'), outsider).send({ content: 'x' }).expect(404);
  await auth(http().post(root + '/tarjetas/' + cardId + '/comentarios'), observer).send({ content: 'x' }).expect(403);
  await auth(http().post(root + '/tarjetas/' + cardId + '/comentarios'), admin).send({ content: '   ' }).expect(400);
  await auth(http().post(root + '/tarjetas/' + cardId + '/comentarios'), admin).send({ content: 'ok', authorId: admin.id }).expect(400);
  await auth(http().post(root + '/tarjetas/' + cardId + '/comentarios'), admin).send({}).expect(400);

  const created = await auth(http().post(root + '/tarjetas/' + cardId + '/comentarios'), member)
    .send({ content: '  Avance registrado  ' })
    .expect(201);
  expect(created.body).toMatchObject({
    id: expect.any(String),
    cardId,
    authorId: member.id,
    content: 'Avance registrado',
    authorName: 'Member',
  });
  expect(typeof (created.body as { createdAt: string }).createdAt).toBe('string');
  expect((created.body as Record<string, unknown>).email).toBeUndefined();

  const detail = (await auth(http().get(root + '/tarjetas/' + cardId), observer).expect(200)).body as CardDetail;
  expect(detail.comments).toHaveLength(1);
  expect(detail.comments[0]).toMatchObject({
    authorId: member.id,
    content: 'Avance registrado',
    authorName: 'Member',
  });
  expect((detail.comments[0] as unknown as Record<string, unknown>).email).toBeUndefined();

  // autor sigue visible tras baja de membresia (nombre actual resuelto en EP-20)
  await auth(http().delete(root + '/tableros/' + boardId + '/miembros/' + member.id), admin).expect(204);
  const formerName = 'Ex miembro';
  await pool.query('UPDATE public.usuarios SET nombre = $2 WHERE id_usuario = $1', [member.id, formerName]);
  const detailAfter = (await auth(http().get(root + '/tarjetas/' + cardId), admin).expect(200)).body as CardDetail;
  expect(detailAfter.comments[0]).toMatchObject({ authorId: member.id, authorName: formerName, content: 'Avance registrado' });
  expect(memberId).toBeTruthy();

  const events = await history(boardId);
  const commentEvent = events.find((e) => e.accion === 'COMMENT_CREATED');
  expect(commentEvent).toMatchObject({ id_tarjeta: cardId });
  expect(commentEvent?.detalle).not.toContain('Avance registrado');
});
