import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const root = '/api/v1';
const id = '11111111-1111-4111-8111-111111111111';
const route = (path: string) => root + path.replaceAll(':id', id);
const allowedOrigin = 'http://localhost:4200';
let app: NestExpressApplication;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}

beforeAll(async () => {
  requireIsolatedDb();
  const module = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = module.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: false,
  });
  configureHttp(app);
  await app.init();
});

afterAll(async () => {
  await app?.close();
});

// The pre-routing media check is registered separately from the Nest controllers.
const jsonRoutes = [
  ['02', 'post', '/auth/login'],
  ['05', 'patch', '/usuarios/me'],
  ['06', 'patch', '/usuarios/me/password'],
  ['08', 'post', '/tableros'],
  ['09', 'patch', '/tableros/:id'],
  ['10', 'patch', '/tableros/:id/archivo'],
  ['13', 'post', '/tableros/:id/miembros'],
  ['14', 'patch', '/tableros/:id/miembros/:id'],
  ['17', 'post', '/tableros/:id/listas'],
  ['18', 'patch', '/listas/:id'],
  ['19', 'patch', '/listas/:id/archivo'],
  ['22', 'patch', '/tarjetas/:id'],
  ['24', 'patch', '/tarjetas/:id/mover'],
  ['25', 'put', '/tarjetas/:id/selectores'],
  ['26', 'post', '/tableros/:id/etiquetas'],
  ['27', 'patch', '/etiquetas/:id'],
  ['32', 'post', '/checklists/:id/items'],
  ['33', 'patch', '/items/:id'],
  ['34', 'patch', '/items/:id/estado'],
  ['36', 'post', '/tarjetas/:id/comentarios'],
] as const;

it.each(jsonRoutes)(
  'EP-%s exige tipo JSON en %s %s',
  async (_ep, method, path) => {
    await http()
      [method](route(path))
      .set('Content-Type', 'text/plain')
      .send('{}')
      .expect(415)
      .expect('Cache-Control', 'no-store')
      .expect({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Formato HTTP no admitido',
      });
  },
);

it('EP-01 distingue JSON ordinario de un tipo JSON con otra semántica', async () => {
  await http()
    .post(root + '/auth/registro')
    .set('Content-Type', 'application/merge-patch+json')
    .send('{}')
    .expect(415)
    .expect('Cache-Control', 'no-store')
    .expect({
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: 'Formato HTTP no admitido',
    });
});

it('EP-24 aplica el límite ordinario de JSON también sin sesión', async () => {
  await http()
    .patch(route('/tarjetas/:id/mover'))
    .send({
      sourceId: id,
      destinationId: id,
      beforeId: null,
      note: 'n'.repeat(256 * 1024),
    })
    .expect(413)
    .expect({ code: 'BODY_TOO_LARGE', message: 'El cuerpo excede el límite' });
});

it('EP-24 informa formato no admitido para un charset que no sea UTF-8', async () => {
  await http()
    .patch(route('/tarjetas/:id/mover'))
    .set('Content-Type', 'application/json; charset=iso-8859-1')
    .send(JSON.stringify({ sourceId: id, destinationId: id, beforeId: null }))
    .expect(415)
    .expect({
      code: 'UNSUPPORTED_MEDIA_TYPE',
      message: 'Formato HTTP no admitido',
    });
});

it('EP-25 permite la precondición If-Match en el preflight desde Angular', async () => {
  const response = await http()
    .options(route('/tarjetas/:id/selectores'))
    .set('Origin', allowedOrigin)
    .set('Access-Control-Request-Method', 'PUT')
    .set(
      'Access-Control-Request-Headers',
      'authorization,content-type,if-match',
    )
    .expect(204, '')
    .expect('Access-Control-Allow-Origin', allowedOrigin)
    .expect('Cache-Control', 'no-store');
  expect(
    String(response.headers['access-control-allow-headers'])
      .toLowerCase()
      .split(','),
  ).toEqual(
    expect.arrayContaining(['authorization', 'content-type', 'if-match']),
  );
  expect(
    String(response.headers['access-control-allow-methods']).split(','),
  ).toContain('PUT');
  expect(response.headers['access-control-allow-credentials']).toBeUndefined();
});

it('el preflight para otro origen no concede acceso a ese origen', async () => {
  const origin = 'https://no-autorizado.example.test';
  const response = await http()
    .options(route('/tarjetas/:id/selectores'))
    .set('Origin', origin)
    .set('Access-Control-Request-Method', 'PUT')
    .set('Access-Control-Request-Headers', 'authorization,if-match')
    .expect(204);
  expect([origin, '*']).not.toContain(
    response.headers['access-control-allow-origin'],
  );
});

it('una ruta ausente de API responde con 404 JSON y no-store', async () => {
  await http()
    .get(root + '/ruta-ausente')
    .expect(404)
    .expect('Cache-Control', 'no-store')
    .expect('Content-Type', /application\/json/)
    .expect(({ body }: { body: unknown }) => {
      expect(body).toMatchObject({ statusCode: 404 });
    });
});
