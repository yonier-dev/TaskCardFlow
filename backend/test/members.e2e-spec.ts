import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import type { BoardRole } from '../src/common/board-access.js';
import { BoardEvents } from '../src/common/board-events.js';
import type { Kanban } from '../src/common/kanban-projection.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import type { Member } from '../src/members/members.dto.js';
import { MembersRepository } from '../src/members/members.repository.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const base = '/api/v1/tableros';
const password = 'Fixture-miembros-2026';
interface Actor {
  id: string;
  email: string;
  name: string;
  token: string;
}
let app: NestExpressApplication;
let pool: Pool;
let creator: Actor;
let admin: Actor;
let member: Actor;
let observer: Actor;
let outsider: Actor;
let candidate: Actor;
const url = (board: string) => base + '/' + board + '/miembros';
function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}
function auth(req: request.Test, actor: Actor) {
  return req.set('Authorization', 'Bearer ' + actor.token);
}
function list(board: string, actor = creator) {
  return auth(http().get(url(board)), actor);
}
function add(board: string, email: string, role: BoardRole, actor = creator) {
  return auth(http().post(url(board)), actor).send({ email, role });
}
function change(
  board: string,
  target: string,
  role: BoardRole,
  actor = creator,
) {
  return auth(http().patch(url(board) + '/' + target), actor).send({ role });
}
function remove(board: string, target: string, actor = creator) {
  return auth(http().delete(url(board) + '/' + target), actor);
}
function kanban(board: string, actor = creator) {
  return auth(http().get(base + '/' + board + '/kanban'), actor);
}
async function register(name: string): Promise<Actor> {
  const email = 'kan40-' + name.toLowerCase() + '@example.org';
  await http()
    .post('/api/v1/auth/registro')
    .send({ email, name, password })
    .expect(201);
  const result = await http()
    .post('/api/v1/auth/login')
    .send({ email, password })
    .expect(200);
  const { accessToken, user } = result.body as {
    accessToken: string;
    user: { id: string };
  };
  return { id: user.id, email, name, token: accessToken };
}
async function board(actor = creator): Promise<string> {
  const answer = await auth(http().post(base), actor)
    .send({ name: 'Miembros' })
    .expect(201);
  return (answer.body as { id: string }).id;
}
async function attach(
  boardId: string,
  account: Actor,
  role: BoardRole,
): Promise<Member> {
  return (await add(boardId, account.email, role).expect(201)).body as Member;
}
async function events(boardId: string) {
  const { rows } = await pool.query<{
    accion: string;
    id_usuario: string;
    actor_nombre: string;
    id_tarjeta: string | null;
    detalle: string;
  }>(
    'SELECT accion, id_usuario, actor_nombre, id_tarjeta, detalle FROM public.historial WHERE id_tablero = $1 ORDER BY fecha_hora, id_historial',
    [boardId],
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
  [creator, admin, member, observer, outsider, candidate] = await Promise.all(
    ['Creator', 'Admin', 'Member', 'Observer', 'Outsider', 'Candidate'].map(
      register,
    ),
  );
});
afterAll(async () => {
  await app?.close();
});

it('creates each role and returns the ordered exact administrative DTO', async () => {
  const id = await board();
  const created = await add(
    id.toUpperCase(),
    '  ' + admin.email.toUpperCase() + '  ',
    'ADMIN',
  ).expect(201);
  const others = [
    created.body as Member,
    await attach(id, member, 'MIEMBRO'),
    await attach(id, observer, 'OBSERVADOR'),
  ];
  expect(created.headers.location).toBeUndefined();
  for (const [entry, account] of others.map(
    (item, i) => [item, [admin, member, observer][i]] as const,
  )) {
    expect(entry).toEqual({
      id: expect.any(String),
      boardId: id,
      userId: account.id,
      role: entry.role,
      name: account.name,
      email: account.email,
      isCreator: false,
    });
    expect(entry.id).not.toBe(account.id);
  }
  expect(others.map(({ role }) => role)).toEqual([
    'ADMIN',
    'MIEMBRO',
    'OBSERVADOR',
  ]);
  await pool.query(
    "UPDATE public.miembros_tablero SET fecha_ingreso = '2025-01-01T00:00:00Z' WHERE id_tablero = $1 AND id_usuario <> $2",
    [id, creator.id],
  );
  const { body } = await list(id, admin)
    .expect(200)
    .expect('Cache-Control', 'no-store');
  const directory = body as Member[];
  expect(directory).toEqual([
    ...others.sort((a, b) => (a.id < b.id ? -1 : Number(a.id > b.id))),
    {
      id: expect.any(String),
      boardId: id,
      userId: creator.id,
      role: 'ADMIN',
      name: creator.name,
      email: creator.email,
      isCreator: true,
    },
  ]);
  const visible = (await kanban(id, observer).expect(200)).body as Kanban;
  for (const person of visible.people)
    expect(Object.keys(person).sort()).toEqual(['id', 'name', 'userId']);
  expect(visible.people).toHaveLength(4);
});

it('checks board authorization before email lookup and hides archive state from other roles', async () => {
  const id = await board();
  await attach(id, member, 'MIEMBRO');
  await attach(id, observer, 'OBSERVADOR');
  await http().get(url(id)).expect(401);
  const lookup = vi.spyOn(app.get(MembersRepository), 'account');
  try {
    for (const actor of [member, observer, outsider]) {
      const expected = actor === outsider ? 404 : 403;
      await list(id, actor).expect(expected);
      await add(id, candidate.email, 'MIEMBRO', actor).expect(expected);
      await change(id, candidate.id, 'ADMIN', actor).expect(expected);
      await remove(id, candidate.id, actor).expect(expected);
    }
    await auth(http().patch(base + '/' + id + '/archivo'), creator)
      .send({ archived: true })
      .expect(200);
    await list(id).expect(409, /ARCHIVED/);
    await add(id, candidate.email, 'MIEMBRO').expect(409, /ARCHIVED/);
    await change(id, member.id, 'ADMIN').expect(409, /ARCHIVED/);
    await remove(id, member.id).expect(409, /ARCHIVED/);
    await list(id, member).expect(403);
    await list(id, outsider).expect(404);
    expect(lookup).not.toHaveBeenCalled();
  } finally {
    lookup.mockRestore();
  }
});

it('validates bodies, UUID, media type and concurrently rejects duplicate membership', async () => {
  const id = await board();
  await add(id, 'missing@example.org', 'ADMIN').expect(404);
  await add(id, 'invalid', 'ADMIN').expect(400);
  await auth(http().post(url(id)), creator)
    .send({ email: candidate.email, role: 'admin' })
    .expect(400);
  await auth(http().post(url(id)), creator)
    .send({ email: candidate.email, role: 'ADMIN', extra: 1 })
    .expect(400);
  await auth(http().post(url(id)), creator)
    .type('text')
    .send('not JSON')
    .expect(415);
  await auth(http().patch(url(id) + '/' + candidate.id), creator)
    .type('text')
    .send('not JSON')
    .expect(415);
  await list('invalid').expect(400, /boardId/);
  await change(id, 'invalid', 'ADMIN').expect(400, /userId/);
  await remove(id, candidate.id).send({ extra: true }).expect(400);
  await list(id).send({ extra: true }).expect(400);

  const results = await Promise.all([
    add(id, candidate.email, 'MIEMBRO'),
    add(id, candidate.email.toUpperCase(), 'OBSERVADOR'),
  ]);
  expect(results.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
    201, 409,
  ]);
  expect(results.find(({ status }) => status === 409)?.body).toMatchObject({
    code: 'MEMBER_DUPLICATE',
  });
  await add(id, candidate.email, 'ADMIN').expect(409, /MEMBER_DUPLICATE/);
  expect((await events(id)).map(({ accion }) => accion)).toEqual([
    'BOARD_CREATED',
    'MEMBER_ADDED',
  ]);
});

it('protects the creator, scopes userId and avoids updating a role no-op', async () => {
  const id = await board();
  const other = await board(outsider);
  await attach(id, admin, 'ADMIN');
  const m = await attach(id, member, 'MIEMBRO');
  const otherMembership = (
    await add(other, observer.email, 'MIEMBRO', outsider).expect(201)
  ).body as Member;
  const snapshot = await events(id);

  await change(id, creator.id, 'ADMIN', admin).expect(409, /CREATOR_PROTECTED/);
  await change(id, creator.id, 'OBSERVADOR', admin).expect(
    409,
    /CREATOR_PROTECTED/,
  );
  await remove(id, creator.id, admin).expect(409, /CREATOR_PROTECTED/);
  await change(id, m.id, 'ADMIN').expect(404);
  await remove(id, m.id).expect(404);
  await change(id, otherMembership.userId, 'ADMIN').expect(404);
  await remove(id, otherMembership.userId).expect(404);
  const rowVersion = async () => {
    const {
      rows: [row],
    } = await pool.query<{ version: string }>(
      'SELECT xmin::text AS version FROM public.miembros_tablero WHERE id_miembro = $1',
      [m.id],
    );
    return row.version;
  };
  const before = await rowVersion();
  await change(id, m.userId.toUpperCase(), 'MIEMBRO').expect(200, m);
  expect(await rowVersion()).toBe(before);
  expect(await events(id)).toEqual(snapshot);

  await change(id, m.userId, 'OBSERVADOR').expect(200, {
    ...m,
    role: 'OBSERVADOR',
  });
  expect((await events(id)).map((row) => row.accion)).toEqual([
    ...snapshot.map((row) => row.accion),
    'MEMBER_ROLE_CHANGED',
  ]);
  const { body } = await list(other, outsider).expect(200);
  expect(body).toEqual(expect.arrayContaining([otherMembership]));
});

it('accepts self-demotion and self-removal and reevaluates authorization on the next request', async () => {
  const id = await board();
  const adminEntry = await attach(id, admin, 'ADMIN');
  await change(id, admin.id, 'MIEMBRO', admin).expect(200, {
    ...adminEntry,
    role: 'MIEMBRO',
  });
  await list(id, admin).expect(403);
  const { body } = await kanban(id, admin).expect(200);
  expect((body as Kanban).board.role).toBe('MIEMBRO');
  await change(id, admin.id, 'ADMIN').expect(200);
  const answer = await remove(id, admin.id, admin).expect(204);
  expect(answer.text).toBe('');
  await list(id, admin).expect(404);
  await kanban(id, admin).expect(404);
  await remove(id, admin.id).expect(404);
  const audit = await events(id);
  expect(audit.at(-1)).toMatchObject({
    accion: 'MEMBER_REMOVED',
    id_usuario: admin.id,
    actor_nombre: admin.name,
    id_tarjeta: null,
  });
  expect(
    audit.filter(({ accion }) => accion === 'MEMBER_REMOVED'),
  ).toHaveLength(1);
  for (const event of audit) expect(event.detalle).not.toContain(admin.email);
});

async function withAssignments() {
  const boardId = await board();
  const departing = await attach(boardId, candidate, 'MIEMBRO');
  const staying = await attach(boardId, observer, 'OBSERVADOR');
  const [active, archived, retired, untouched] = Array.from({ length: 4 }, () =>
    randomUUID(),
  );
  const {
    rows: [list],
  } = await pool.query<{ id_lista: string }>(
    "INSERT INTO public.listas (id_tablero,nombre,posicion) VALUES ($1,'Pendientes',0) RETURNING id_lista",
    [boardId],
  );
  await pool.query(
    `INSERT INTO public.tarjetas (id_tablero,id_lista,id_tarjeta,titulo,posicion,archivada,eliminada_en,fecha_actualizacion)
     VALUES ($1,$2,$3,'Active',0,false,NULL,'2025-01-01T00:00:00Z'),
            ($1,$2,$4,'Archived',1,true,NULL,'2025-01-01T00:00:00Z'),
            ($1,$2,$5,'Retired',0,false,now(),'2025-01-01T00:00:00Z'),
            ($1,$2,$6,'Untouched',2,false,NULL,'2025-01-01T00:00:00Z')`,
    [boardId, list.id_lista, active, archived, retired, untouched],
  );
  await pool.query(
    'INSERT INTO public.asignaciones (id_tablero,id_miembro,id_tarjeta) VALUES ($1,$2,$3),($1,$2,$4),($1,$2,$5),($1,$6,$3)',
    [boardId, departing.id, active, archived, retired, staying.id],
  );
  await pool.query(
    "INSERT INTO public.comentarios (id_tarjeta,id_usuario,contenido) VALUES ($1,$2,'Fixture comment')",
    [active, candidate.id],
  );
  await pool.query(
    "INSERT INTO public.historial (id_usuario,actor_nombre,id_tablero,id_tarjeta,accion,detalle) VALUES ($1,$2,$3,$4,'CARD_UPDATED','Fixture event')",
    [candidate.id, candidate.name, boardId, retired],
  );
  return { boardId, departing, staying, active, archived, retired, untouched };
}

async function deletionSnapshot(boardId: string, cardId: string) {
  const {
    rows: [state],
  } = await pool.query<{
    cards: { id_tarjeta: string; fecha_actualizacion: string }[];
    assignments: { id_miembro: string }[];
    memberships: { id_miembro: string }[];
    comments: { id_usuario: string }[];
  }>(
    `SELECT
     (SELECT jsonb_agg(t ORDER BY id_tarjeta) FROM public.tarjetas t WHERE id_tablero = $1) AS cards,
     (SELECT jsonb_agg(a ORDER BY id_asignacion) FROM public.asignaciones a WHERE id_tablero = $1) AS assignments,
     (SELECT jsonb_agg(m ORDER BY id_miembro) FROM public.miembros_tablero m WHERE id_tablero = $1) AS memberships,
     (SELECT jsonb_agg(c ORDER BY id_comentario) FROM public.comentarios c WHERE id_tarjeta = $2) AS comments`,
    [boardId, cardId],
  );
  return state;
}

it('cascades assignments and touches only affected cards, preserving authors and history', async () => {
  const f = await withAssignments();
  const state = await deletionSnapshot(f.boardId, f.active);
  const beforeEvents = await events(f.boardId);
  const before = (await kanban(f.boardId).expect(200)).body as Kanban;
  expect(
    before.cards.find(({ id }) => id === f.active)?.assigneeIds,
  ).toHaveLength(2);
  await remove(f.boardId, f.departing.userId).expect(204);
  const after = await deletionSnapshot(f.boardId, f.active);
  expect(after.assignments).toEqual(
    state.assignments.filter((entry) => entry.id_miembro !== f.departing.id),
  );
  expect(after.memberships).toEqual(
    state.memberships.filter((entry) => entry.id_miembro !== f.departing.id),
  );
  expect(after.comments).toEqual(state.comments);
  expect(after.comments[0].id_usuario).toBe(candidate.id);
  for (const [index, previous] of state.cards.entries()) {
    const current = after.cards[index];
    if (previous.id_tarjeta === f.untouched) expect(current).toEqual(previous);
    else {
      expect([f.active, f.archived, f.retired]).toContain(previous.id_tarjeta);
      expect(Date.parse(current.fecha_actualizacion)).toBeGreaterThan(
        Date.parse(previous.fecha_actualizacion),
      );
      expect(current).toEqual({
        ...previous,
        fecha_actualizacion: current.fecha_actualizacion,
      });
    }
  }

  const view = (await kanban(f.boardId).expect(200)).body as Kanban;
  expect(view.cards.find(({ id }) => id === f.active)?.assigneeIds).toEqual([
    f.staying.id,
  ]);
  expect(
    view.cards.find(({ id }) => id === f.active)?.selectorsVersion,
  ).not.toBe(before.cards.find(({ id }) => id === f.active)?.selectorsVersion);
  expect(view.cards.find(({ id }) => id === f.untouched)).toEqual(
    before.cards.find(({ id }) => id === f.untouched),
  );
  expect(view.people.some(({ id }) => id === f.departing.id)).toBe(false);
  const afterEvents = await events(f.boardId);
  expect(afterEvents.slice(0, -1)).toEqual(beforeEvents);
  expect(afterEvents.at(-1)).toMatchObject({
    accion: 'MEMBER_REMOVED',
    id_tarjeta: null,
  });
  await remove(f.boardId, f.departing.userId).expect(404);
  expect(await events(f.boardId)).toEqual(afterEvents);
});

it('rolls back membership, cascade, timestamps and history when event insertion fails', async () => {
  const f = await withAssignments();
  const before = await deletionSnapshot(f.boardId, f.active);
  const audit = await events(f.boardId);
  const writer = app.get(BoardEvents);
  const append = writer.append.bind(writer);
  const fault = vi
    .spyOn(writer, 'append')
    .mockImplementation((client, actor, event) =>
      append(client, actor, { ...event, detail: '' }),
    );
  try {
    await add(f.boardId, outsider.email, 'ADMIN').expect(500);
    await change(f.boardId, candidate.id, 'ADMIN').expect(500);
    await remove(f.boardId, candidate.id).expect(500, {
      code: 'INTERNAL_ERROR',
      message: 'Error interno',
    });
    expect(await deletionSnapshot(f.boardId, f.active)).toEqual(before);
    expect(await events(f.boardId)).toEqual(audit);
  } finally {
    fault.mockRestore();
  }
});

it.each(['demoted', 'removed'])(
  'rechecks authorization when an ADMIN is %s during a concurrent role request',
  async (access) => {
    const id = await board();
    await attach(id, admin, 'ADMIN');
    await attach(id, candidate, 'MIEMBRO');
    const blocker = await pool.connect();
    let pending: Promise<request.Response> | undefined;
    try {
      const {
        rows: [backend],
      } = await blocker.query<{ pid: number }>(
        'SELECT pg_backend_pid() AS pid',
      );
      await blocker.query('BEGIN');
      await blocker.query(
        'SELECT id_tablero FROM public.tableros WHERE id_tablero = $1 FOR UPDATE',
        [id],
      );
      pending = change(id, candidate.id, 'ADMIN', admin).then(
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
        access === 'demoted'
          ? "UPDATE public.miembros_tablero SET rol = 'MIEMBRO' WHERE id_tablero = $1 AND id_usuario = $2"
          : 'DELETE FROM public.miembros_tablero WHERE id_tablero = $1 AND id_usuario = $2',
        [id, admin.id],
      );
      await blocker.query('COMMIT');
      expect((await pending).status).toBe(access === 'demoted' ? 403 : 404);
      const { body } = await list(id).expect(200);
      expect(
        (body as Member[]).find((m) => m.userId === candidate.id)?.role,
      ).toBe('MIEMBRO');
      expect((await events(id)).map((row) => row.accion)).toEqual([
        'BOARD_CREATED',
        'MEMBER_ADDED',
        'MEMBER_ADDED',
      ]);
    } finally {
      await blocker.query('ROLLBACK');
      blocker.release();
      await pending;
    }
  },
);
