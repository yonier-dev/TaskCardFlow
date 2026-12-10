import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { Activity } from '../src/boards/board-activity.js';
import type { Card } from '../src/common/card-projection.js';
import type { Kanban } from '../src/common/kanban-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

interface Actor {
  id: string;
  name: string;
  email: string;
  token: string;
}

const prefix = '/api/v1';
const password = 'fixture-activity-2026';
const privateDescription = 'Descripción privada de la tarjeta de prueba';
let app: NestExpressApplication;
let pool: Pool;
let admin: Actor;
let member: Actor;
let observer: Actor;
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

function historyPath(boardId: string) {
  return boardPath(boardId) + '/historial';
}

async function activities(boardId: string) {
  return (await auth(http().get(historyPath(boardId))).expect(200))
    .body as Activity[];
}

async function register(name: string): Promise<Actor> {
  const email = 'kan47-' + name.toLowerCase() + '@example.org';
  await http()
    .post(prefix + '/auth/registro')
    .send({ email, password, name })
    .expect(201);
  const { body } = await http()
    .post(prefix + '/auth/login')
    .send({ email, password })
    .expect(200);
  const login = body as { accessToken: string; user: { id: string } };
  return { email, name, token: login.accessToken, id: login.user.id };
}

async function createBoard(actor = admin) {
  const { body } = await auth(http().post(prefix + '/tableros'), actor)
    .send({ name: 'Tablero de auditoría' })
    .expect(201);
  return (body as { id: string }).id;
}

async function join(boardId: string, actor: Actor, role: string) {
  const { body } = await auth(http().post(boardPath(boardId) + '/miembros'))
    .send({ email: actor.email, role })
    .expect(201);
  return (body as { id: string }).id;
}

async function createList(boardId: string, wipLimit: number | null = null) {
  const { body } = await auth(http().post(boardPath(boardId) + '/listas'))
    .send({ name: 'Activas', wipLimit })
    .expect(201);
  return (body as { id: string }).id;
}

async function createCard(listId: string, title = 'Título') {
  const { body } = await auth(
    http().post(prefix + '/listas/' + listId + '/tarjetas'),
  )
    .send({ title, description: privateDescription })
    .expect(201);
  return body as Card;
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
  [admin, member, observer, revoked] = await Promise.all(
    ['Admin', 'Member', 'Observer', 'Revoked'].map(register),
  );
});

afterAll(async () => {
  await app?.close();
});

it('authorizes only a current administrator of the active board and validates the request', async () => {
  const boardId = await createBoard();
  await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');
  const path = historyPath(boardId);
  await auth(http().get(path)).expect(200).expect('Cache-Control', 'no-store');
  await http().get(path).expect(401);
  await http().get(path).set('Authorization', 'Bearer invalid').expect(401);
  await auth(http().get(path), revoked).expect(404, /NOT_FOUND/);
  await auth(http().post(prefix + '/auth/logout'), revoked).expect(204);
  await auth(http().get(path), revoked).expect(401);
  await auth(http().get(historyPath(randomUUID()))).expect(404, /NOT_FOUND/);
  await auth(http().get(historyPath('invalid'))).expect(400, /boardId/);
  await auth(http().get(path)).query({ limit: 1 }).expect(400);
  await auth(http().get(path)).send({ extra: true }).expect(400);

  for (const actor of [member, observer])
    await auth(http().get(path), actor).expect(403, /FORBIDDEN/);
  await auth(http().patch(boardPath(boardId) + '/archivo'))
    .send({ archived: true })
    .expect(200);
  await auth(http().get(path)).expect(409, /ARCHIVED/);
  for (const actor of [member, observer])
    await auth(http().get(path), actor).expect(403, /FORBIDDEN/);
  const outsider = await register('Unrelated');
  await auth(http().get(path), outsider).expect(404, /NOT_FOUND/);
});

it('orders historical events by timestamp and UUID, keeps legacy null, and isolates boards', async () => {
  const boardId = await createBoard();
  const otherBoard = await createBoard();
  const low = '00000000-0000-4000-8000-000000004701';
  const high = '00000000-0000-4000-8000-000000004702';
  const legacy = '00000000-0000-4000-8000-000000004703';
  const actor = await register('Historic');
  await join(boardId, actor, 'MIEMBRO');
  const listId = await createList(boardId);
  const card = await createCard(listId);
  await auth(http().delete(prefix + '/tarjetas/' + card.id)).expect(204);
  await auth(
    http().delete(boardPath(boardId) + '/miembros/' + actor.id),
  ).expect(204);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Reproduce a row predating M02, then restore its constraint before publishing the fixture.
    await client.query(
      'ALTER TABLE public.historial DROP CONSTRAINT ck_historial_actor_nombre',
    );
    await client.query(
      `INSERT INTO public.historial
         (id_historial, id_tablero, id_usuario, id_tarjeta, actor_nombre, accion, detalle, fecha_hora)
       VALUES ($1, $4, $5, $6, 'Nombre de entonces', 'CARD_UPDATED', 'Editó una tarjeta.', '2100-02-02 12:00:01.125+02'),
              ($2, $4, $5, NULL, 'Nombre de entonces', 'LIST_UPDATED', 'Editó una lista.', '2100-02-02 12:00:01.125+02'),
              ($3, $4, $5, NULL, NULL, 'LIST_CREATED', 'Creó una lista.', '2100-02-02 12:00:00+02')`,
      [low, high, legacy, boardId, actor.id, card.id],
    );
    await client.query(`ALTER TABLE public.historial ADD CONSTRAINT ck_historial_actor_nombre
      CHECK (actor_nombre IS NOT NULL AND actor_nombre ~ '[^[:space:]]') NOT VALID`);
    await client.query(
      'UPDATE public.usuarios SET nombre = $1 WHERE id_usuario = $2',
      ['Nombre actual', actor.id],
    );
    await client.query('COMMIT');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }

  const result = await activities(boardId);
  expect(result.slice(0, 3)).toEqual([
    {
      id: high,
      boardId,
      cardId: null,
      actorId: actor.id,
      actorName: 'Nombre de entonces',
      action: 'LIST_UPDATED',
      detail: 'Editó una lista.',
      createdAt: '2100-02-02T10:00:01.125Z',
    },
    {
      id: low,
      boardId,
      cardId: card.id,
      actorId: actor.id,
      actorName: 'Nombre de entonces',
      action: 'CARD_UPDATED',
      detail: 'Editó una tarjeta.',
      createdAt: '2100-02-02T10:00:01.125Z',
    },
    {
      id: legacy,
      boardId,
      cardId: null,
      actorId: actor.id,
      actorName: null,
      action: 'LIST_CREATED',
      detail: 'Creó una lista.',
      createdAt: '2100-02-02T10:00:00.000Z',
    },
  ]);
  expect(result.every((row) => row.boardId === boardId)).toBe(true);
  expect(await activities(otherBoard)).toMatchObject([
    { boardId: otherBoard, action: 'BOARD_CREATED' },
  ]);
});

it('returns an empty array for an authorized historical board with no recorded events', async () => {
  const boardId = randomUUID();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      'INSERT INTO public.tableros (id_tablero, id_creador, nombre) VALUES ($1, $2, $3)',
      [boardId, admin.id, 'Tablero sin eventos'],
    );
    await client.query(
      "INSERT INTO public.miembros_tablero (id_tablero, id_usuario, rol) VALUES ($1, $2, 'ADMIN')",
      [boardId, admin.id],
    );
    await client.query('COMMIT');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
  expect(await activities(boardId)).toEqual([]);
});

it('audits every implemented action, keeps archived and retired events and omits request data', async () => {
  const boardId = await createBoard();
  const board = boardPath(boardId);
  await auth(http().patch(board)).send({ name: 'Renombrado' }).expect(200);
  for (const archived of [true, false]) {
    await auth(http().patch(board + '/archivo'))
      .send({ archived })
      .expect(200);
  }
  const membership = await join(boardId, member, 'MIEMBRO');
  const memberPath = board + '/miembros/' + member.id;
  await auth(http().patch(memberPath)).send({ role: 'OBSERVADOR' }).expect(200);
  const listId = await createList(boardId);
  const listPath = prefix + '/listas/' + listId;
  await auth(http().patch(listPath)).send({ name: 'Editada' }).expect(200);
  for (const archived of [true, false]) {
    await auth(http().patch(listPath + '/archivo'))
      .send({ archived })
      .expect(200);
  }
  const card = await createCard(listId);
  const cardPath = prefix + '/tarjetas/' + card.id;
  await auth(http().patch(cardPath))
    .send({ description: privateDescription + ' editada' })
    .expect(200);
  const { body } = await auth(http().post(board + '/etiquetas'))
    .send({ name: 'Etiqueta privada del fixture', color: '#123456' })
    .expect(201);
  const labelId = (body as { id: string }).id;
  const labelPath = prefix + '/etiquetas/' + labelId;
  await auth(http().patch(labelPath)).send({ color: '#654321' }).expect(200);
  await auth(http().put(cardPath + '/selectores'))
    .set('If-Match', '"' + card.selectorsVersion + '"')
    .send({
      assigneeIds: [membership],
      labelIds: [labelId],
      dueDate: null,
      priority: 'Media',
    })
    .expect(200);
  await auth(http().delete(memberPath)).expect(204);
  await auth(http().delete(labelPath)).expect(204);
  await auth(http().delete(cardPath)).expect(204);
  await auth(http().patch(listPath + '/archivo'))
    .send({ archived: true })
    .expect(200);

  const result = await activities(boardId);
  const expected = [
    'BOARD_CREATED',
    'BOARD_RENAMED',
    'BOARD_ARCHIVED',
    'BOARD_RESTORED',
    'MEMBER_ADDED',
    'MEMBER_ROLE_CHANGED',
    'MEMBER_REMOVED',
    'LIST_CREATED',
    'LIST_UPDATED',
    'LIST_ARCHIVED',
    'LIST_RESTORED',
    'LIST_ARCHIVED',
    'CARD_CREATED',
    'CARD_UPDATED',
    'CARD_REMOVED',
    'SELECTORS_UPDATED',
    'LABEL_CREATED',
    'LABEL_UPDATED',
    'LABEL_DELETED',
  ];
  expect(result.map(({ action }) => action).sort()).toEqual(expected.sort());
  for (const entry of result) {
    expect(entry).toMatchObject({
      boardId,
      actorId: admin.id,
      actorName: admin.name,
      cardId: /^(CARD_|SELECTORS_)/.test(entry.action) ? card.id : null,
    });
    expect(entry.detail.trim()).not.toBe('');
  }
  const serialized = JSON.stringify(result);
  for (const value of [
    admin.email,
    member.email,
    password,
    admin.token,
    privateDescription,
    'Etiqueta privada del fixture',
  ])
    expect(serialized).not.toContain(value);

  await auth(http().patch(board)).send({ name: '  Renombrado  ' }).expect(200);
  await auth(http().patch(listPath + '/archivo'))
    .send({ archived: true })
    .expect(409);
  await auth(http().delete(cardPath)).expect(204);
  await auth(http().delete(labelPath)).expect(404);
  expect(await activities(boardId)).toEqual(result);
});

it('provides A/M/O the same filterable Kanban data and WIP over the full active set', async () => {
  const boardId = await createBoard();
  const board = boardPath(boardId);
  const assignee = await join(boardId, member, 'MIEMBRO');
  await join(boardId, observer, 'OBSERVADOR');
  const listId = await createList(boardId, 4);
  const archiveId = await createList(boardId);
  const match = await createCard(listId, 'Revisión de entregables');
  const other = await createCard(listId, 'Segunda tarjeta activa');
  const retired = await createCard(listId, 'Retirada');
  const archived = await createCard(listId, 'Archivada');
  await createCard(archiveId, 'Lista archivada');
  await auth(http().delete(prefix + '/tarjetas/' + retired.id)).expect(204);
  await pool.query(
    'UPDATE public.tarjetas SET archivada = true WHERE id_tarjeta = $1',
    [archived.id],
  );
  await auth(http().patch(prefix + '/listas/' + archiveId + '/archivo'))
    .send({ archived: true })
    .expect(200);
  const { body } = await auth(http().post(board + '/etiquetas'))
    .send({ name: 'Para revisión', color: '#123456' })
    .expect(201);
  const labelId = (body as { id: string }).id;
  await auth(http().put(prefix + '/tarjetas/' + match.id + '/selectores'))
    .set('If-Match', '"' + match.selectorsVersion + '"')
    .send({
      assigneeIds: [assignee],
      labelIds: [labelId],
      priority: 'Alta',
      dueDate: '2028-02-29',
    })
    .expect(200);

  for (const [actor, role] of [
    [admin, 'ADMIN'],
    [member, 'MIEMBRO'],
    [observer, 'OBSERVADOR'],
  ] as const) {
    const result = (
      await auth(http().get(board + '/kanban'), actor).expect(200)
    ).body as Kanban;
    expect(result.board).toMatchObject({ id: boardId, archived: false, role });
    expect(result.lists).toMatchObject([
      { id: listId, position: 0, archived: false },
    ]);
    expect(result.cards).toMatchObject([
      {
        id: match.id,
        listId,
        position: 0,
        archived: false,
        title: match.title,
        description: privateDescription,
        assigneeIds: [assignee],
        labelIds: [labelId],
        priority: 'Alta',
        dueAt: '2028-02-29T00:00:00.000Z',
      },
      { id: other.id, listId, position: 1, archived: false },
    ]);
    expect(result.people.find(({ id }) => id === assignee)).toEqual({
      id: assignee,
      userId: member.id,
      name: member.name,
    });
    expect(result.people).toHaveLength(3);
    expect(result.labels).toEqual([
      { id: labelId, boardId, name: 'Para revisión', color: '#123456' },
    ]);
    expect(result.wip).toEqual([
      { listId, limit: 4, activeCount: 2, available: 2, full: false },
    ]);
    expect(
      result.cards.filter(({ labelIds }) => labelIds.includes(labelId)),
    ).toHaveLength(1);
    expect(JSON.stringify(result)).not.toContain(member.email);
  }
});

it('enforces the actual append-only grants as the non-owner PostgreSQL application role', async () => {
  const boardId = await createBoard();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE taskcardflow_app');
    const {
      rows: [role],
    } = await client.query(
      `SELECT current_user AS name, r.rolsuper AS superuser,
         c.relowner = r.oid AS owner,
         has_table_privilege(current_user, c.oid, 'TRUNCATE') AS "canTruncate"
       FROM pg_roles r CROSS JOIN pg_class c
       WHERE r.rolname = current_user AND c.oid = 'public.historial'::regclass`,
    );
    expect(role).toEqual({
      name: 'taskcardflow_app',
      superuser: false,
      owner: false,
      canTruncate: false,
    });

    const {
      rows: [entry],
    } = await client.query<{ id_historial: string }>(
      `INSERT INTO public.historial (id_tablero, id_usuario, actor_nombre, accion, detalle)
       VALUES ($1, $2, $3, 'BOARD_RENAMED', 'Renombró el tablero.')
       RETURNING id_historial`,
      [boardId, admin.id, admin.name],
    );
    const read = await client.query(
      'SELECT accion FROM public.historial WHERE id_historial = $1',
      [entry.id_historial],
    );
    expect(read.rows).toEqual([{ accion: 'BOARD_RENAMED' }]);
    for (const sql of [
      "UPDATE public.historial SET detalle = 'modificado' WHERE id_historial = $1",
      'DELETE FROM public.historial WHERE id_historial = $1',
      'TRUNCATE public.historial',
    ]) {
      await client.query('SAVEPOINT permission_check');
      await expect(
        client.query(sql, sql.includes('$1') ? [entry.id_historial] : []),
      ).rejects.toMatchObject({ code: '42501' });
      await client.query('ROLLBACK TO SAVEPOINT permission_check');
      await client.query('RELEASE SAVEPOINT permission_check');
    }
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});
