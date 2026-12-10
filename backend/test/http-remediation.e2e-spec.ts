import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { TokenService } from '../src/auth/token.service.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const api = '/api/v1';
const password = 'A2-local-test-password';
const email = (name: string) => `kan48-a2-${name}@example.org`;
const invalidToken = 'Bearer invalid';
interface Actor {
  id: string;
  bearer: string;
}
interface Endpoint {
  id: string;
  method: 'get' | 'post' | 'patch' | 'delete';
  route: () => string;
  status: number;
  input?: object;
  public?: boolean;
}

let app: NestExpressApplication;
let pool: Pool;
let admin: Actor;
let logoutActor: Actor;
let logoutRetryActor: Actor;
let candidate: Actor;
let board: string;
let archiveBoard: string;
let roleBoard: string;
let removalBoard: string;
let list: string;
let archiveList: string;
let card: string;
let cardToRemove: string;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}

async function register(name: string): Promise<Actor> {
  await http()
    .post(api + '/auth/registro')
    .send({ name, email: email(name), password })
    .expect(201);
  const { body } = await http()
    .post(api + '/auth/login')
    .send({ email: email(name), password })
    .expect(200);
  const login = body as { accessToken: string; user: { id: string } };
  return { id: login.user.id, bearer: `Bearer ${login.accessToken}` };
}

async function create(path: string, input: object): Promise<string> {
  const { body } = await http()
    .post(api + path)
    .set('Authorization', admin.bearer)
    .send(input)
    .expect(201);
  return (body as { id: string }).id;
}

async function snapshot() {
  const { rows } = await pool.query<Record<string, unknown>>(
    `WITH owners AS (SELECT * FROM public.usuarios WHERE correo LIKE 'kan48-a2-%@example.org'),
      boards AS (SELECT * FROM public.tableros WHERE id_creador IN (SELECT id_usuario FROM owners))
    SELECT
      (SELECT jsonb_agg(to_jsonb(u) ORDER BY id_usuario) FROM owners u) AS users,
      (SELECT jsonb_agg(to_jsonb(s) ORDER BY id_sesion) FROM public.sesiones s
       WHERE id_usuario IN (SELECT id_usuario FROM owners)) AS sessions,
      (SELECT jsonb_agg(to_jsonb(b) ORDER BY id_tablero) FROM boards b) AS boards,
      (SELECT jsonb_agg(to_jsonb(m) ORDER BY id_miembro) FROM public.miembros_tablero m
       WHERE id_tablero IN (SELECT id_tablero FROM boards)) AS members,
      (SELECT jsonb_agg(to_jsonb(l) ORDER BY id_lista) FROM public.listas l
       WHERE id_tablero IN (SELECT id_tablero FROM boards)) AS lists,
      (SELECT jsonb_agg(to_jsonb(c) ORDER BY id_tarjeta) FROM public.tarjetas c
       WHERE id_tablero IN (SELECT id_tablero FROM boards)) AS cards,
      (SELECT jsonb_agg(to_jsonb(h) ORDER BY id_historial) FROM public.historial h
       WHERE id_tablero IN (SELECT id_tablero FROM boards)) AS events`,
  );
  return rows[0];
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
  admin = await register('admin');
  candidate = await register('candidate');
  logoutActor = await register('logout');
  logoutRetryActor = await register('logout-retry');
  board = await create('/tableros', { name: 'Tablero A.2' });
  archiveBoard = await create('/tableros', { name: 'Archivo A.2' });
  roleBoard = await create('/tableros', { name: 'Roles A.2' });
  removalBoard = await create('/tableros', { name: 'Retiro A.2' });
  for (const boardId of [roleBoard, removalBoard]) {
    await create(`/tableros/${boardId}/miembros`, {
      email: email('candidate'),
      role: 'MIEMBRO',
    });
  }
  list = await create(`/tableros/${board}/listas`, {
    name: 'Activa',
    wipLimit: null,
  });
  archiveList = await create(`/tableros/${board}/listas`, {
    name: 'Para archivar',
    wipLimit: null,
  });
  card = await create(`/listas/${list}/tarjetas`, {
    title: 'Tarjeta A.2',
    description: null,
  });
  cardToRemove = await create(`/listas/${list}/tarjetas`, {
    title: 'Tarjeta para retirar',
    description: null,
  });
}, 15_000);

afterAll(async () => {
  await app?.close();
});

const endpoints: Endpoint[] = [
  {
    id: '01',
    method: 'post',
    route: () => '/auth/registro',
    status: 201,
    input: { name: 'New A.2', email: email('new'), password },
    public: true,
  },
  {
    id: '02',
    method: 'post',
    route: () => '/auth/login',
    status: 200,
    input: { email: email('admin'), password },
    public: true,
  },
  { id: '03', method: 'post', route: () => '/auth/logout', status: 204 },
  { id: '07', method: 'get', route: () => '/tableros', status: 200 },
  {
    id: '08',
    method: 'post',
    route: () => '/tableros',
    status: 201,
    input: { name: 'Otro tablero' },
  },
  {
    id: '09',
    method: 'patch',
    route: () => `/tableros/${board}`,
    status: 200,
    input: { name: 'Tablero renombrado' },
  },
  {
    id: '10',
    method: 'patch',
    route: () => `/tableros/${archiveBoard}/archivo`,
    status: 200,
    input: { archived: true },
  },
  {
    id: '11',
    method: 'get',
    route: () => `/tableros/${board}/kanban`,
    status: 200,
  },
  {
    id: '12',
    method: 'get',
    route: () => `/tableros/${board}/miembros`,
    status: 200,
  },
  {
    id: '13',
    method: 'post',
    route: () => `/tableros/${board}/miembros`,
    status: 201,
    input: { email: email('candidate'), role: 'MIEMBRO' },
  },
  {
    id: '14',
    method: 'patch',
    route: () => `/tableros/${roleBoard}/miembros/${candidate.id}`,
    status: 200,
    input: { role: 'OBSERVADOR' },
  },
  {
    id: '15',
    method: 'delete',
    route: () => `/tableros/${removalBoard}/miembros/${candidate.id}`,
    status: 204,
  },
  {
    id: '16',
    method: 'get',
    route: () => `/tableros/${board}/listas/archivadas`,
    status: 200,
  },
  {
    id: '17',
    method: 'post',
    route: () => `/tableros/${board}/listas`,
    status: 201,
    input: { name: 'Otra lista', wipLimit: 2 },
  },
  {
    id: '18',
    method: 'patch',
    route: () => `/listas/${list}`,
    status: 200,
    input: { name: 'Lista renombrada' },
  },
  {
    id: '19',
    method: 'patch',
    route: () => `/listas/${archiveList}/archivo`,
    status: 200,
    input: { archived: true },
  },
  { id: '20', method: 'get', route: () => `/tarjetas/${card}`, status: 200 },
  {
    id: '21',
    method: 'post',
    route: () => `/listas/${list}/tarjetas`,
    status: 201,
    input: { title: 'Alta A.2', description: null },
  },
  {
    id: '22',
    method: 'patch',
    route: () => `/tarjetas/${card}`,
    status: 200,
    input: { title: 'Título nuevo' },
  },
  {
    id: '23',
    method: 'delete',
    route: () => `/tarjetas/${cardToRemove}`,
    status: 204,
  },
];

it.each(endpoints)(
  'EP-$id validates query after authentication and accepts the original request',
  async (ep) => {
    const actor = ep.id === '03' ? logoutActor : admin;
    function send(suffix: string, bearer: string) {
      const req = http()
        [ep.method](api + ep.route() + suffix)
        .set('Authorization', bearer);
      return ep.input ? req.send(ep.input) : req;
    }

    const before = await snapshot();
    if (!ep.public) {
      const unauthenticated = await send('?extra=1', invalidToken).expect(401);
      expect(unauthenticated.body).toMatchObject({ code: 'UNAUTHENTICATED' });
    }
    const rejected = await send(
      '?extra=1',
      ep.public ? invalidToken : actor.bearer,
    ).expect(400);
    expect(rejected.body).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'Solicitud no válida',
    });
    expect(await snapshot()).toEqual(before);

    const accepted = await send(
      '',
      ep.public ? invalidToken : actor.bearer,
    ).expect(ep.status);
    if (ep.status === 204) expect(accepted.text).toBe('');
  },
);

it('keeps root GET unaffected and domain authorization intact when there is no query', async () => {
  await http().get('/?extra=1').expect(200, 'Hello World!');
  await http()
    .get(`${api}/tableros/${archiveBoard}/kanban`)
    .set('Authorization', candidate.bearer)
    .expect(404);
});

it('validates the logout row before query and preserves a revoked session on retries', async () => {
  await http()
    .post(api + '/auth/logout')
    .set('Authorization', logoutRetryActor.bearer)
    .expect(204, '');
  const tokens = app.get(TokenService);
  const absent = tokens.sign({
    ...tokens.fromAuthorization(logoutRetryActor.bearer),
    sid: randomUUID(),
  });
  const before = await snapshot();
  await http()
    .post(api + '/auth/logout?extra')
    .set('Authorization', `Bearer ${absent}`)
    .expect(401);
  await http()
    .post(api + '/auth/logout?extra')
    .set('Authorization', logoutRetryActor.bearer)
    .expect(400);
  await http()
    .post(api + '/auth/logout')
    .set('Authorization', logoutRetryActor.bearer)
    .type('text/plain')
    .expect(204, '');
  await http()
    .post(api + '/auth/logout')
    .set('Authorization', logoutRetryActor.bearer)
    .send({ invalid: true })
    .expect(400);
  await http()
    .get(api + '/tableros?extra=1')
    .set('Authorization', logoutRetryActor.bearer)
    .expect(401);
  expect(await snapshot()).toEqual(before);
});

const cardPayload = JSON.stringify({ title: 'Café 🚀', description: null });
const limit = 256 * 1024;
function sizedCard(bytes: number) {
  const base = JSON.stringify({ title: 'Café 🚀', description: '' });
  return JSON.stringify({
    title: 'Café 🚀',
    description: 'x'.repeat(bytes - Buffer.byteLength(base)),
  });
}

const rejectedJson = [
  {
    name: 'UTF-16LE charset',
    type: 'application/json; charset=utf-16le',
    body: Buffer.from(cardPayload, 'utf16le'),
    status: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
  },
  {
    name: 'ISO-8859-1 charset',
    type: 'application/json; charset=iso-8859-1',
    body: cardPayload,
    status: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
  },
  {
    name: 'incorrect media',
    type: 'text/plain',
    body: cardPayload,
    status: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
  },
  {
    name: 'compressed body',
    type: 'application/json',
    encoding: 'gzip',
    body: gzipSync(cardPayload),
    status: 415,
    code: 'UNSUPPORTED_MEDIA_TYPE',
  },
  {
    name: 'malformed JSON',
    type: 'application/json',
    body: '{"title":',
    status: 400,
    code: 'VALIDATION_ERROR',
  },
  {
    name: 'malformed UTF-8 bytes in otherwise valid JSON',
    type: 'application/json',
    body: Buffer.concat([
      Buffer.from('{"title":"'),
      Buffer.from([0xc3, 0x28]),
      Buffer.from('","description":null}'),
    ]),
    status: 400,
    code: 'VALIDATION_ERROR',
  },
  {
    name: 'body one byte over 256 KiB',
    type: 'application/json',
    body: sizedCard(limit + 1),
    status: 413,
    code: 'BODY_TOO_LARGE',
  },
];

it.each(rejectedJson)(
  'rejects $name without writes or events',
  async ({ type, encoding, body, status, code }) => {
    const before = await snapshot();
    const req = http()
      .post(`${api}/listas/${list}/tarjetas`)
      .set('Authorization', admin.bearer)
      .set('Content-Type', type);
    if (encoding) req.set('Content-Encoding', encoding);
    const response = await req.send(body).expect(status);
    expect(response.body).toMatchObject({ code, message: expect.any(String) });
    expect(await snapshot()).toEqual(before);
  },
);

it.each([
  { name: 'implicit UTF-8', type: 'application/json', body: cardPayload },
  {
    name: 'explicit UTF-8',
    type: 'application/json; charset="UTF-8"',
    body: cardPayload,
  },
  {
    name: 'exactly 256 KiB by bytes',
    type: 'application/json; charset=utf-8',
    body: sizedCard(limit),
  },
])('accepts valid JSON with $name', async ({ type, body }) => {
  const response = await http()
    .post(`${api}/listas/${list}/tarjetas`)
    .set('Authorization', admin.bearer)
    .set('Content-Type', type)
    .send(body)
    .expect(201);
  expect(response.body).toMatchObject({ title: 'Café 🚀' });
});
