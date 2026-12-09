import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createHmac, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { AuthGuard, CurrentAuth } from '../src/auth/auth.guard.js';
import { AuthModule } from '../src/auth/auth.module.js';
import { PasswordService } from '../src/auth/password.service.js';
import type { AuthContext } from '../src/auth/token.service.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

@Controller('test-auth')
class TestAuthController {
  @Get()
  @UseGuards(AuthGuard)
  get(@CurrentAuth() context: AuthContext) {
    return { userId: context.sub };
  }
}

@Module({ imports: [AuthModule], controllers: [TestAuthController] })
class TestAuthModule {}

const registration = '/api/v1/auth/registro';
const login = '/api/v1/auth/login';
const logout = '/api/v1/auth/logout';
const guarded = '/api/v1/test-auth';
const password = 'Solo-pruebas-2026';
const userEmail = 'auth-test@example.org';
let app: NestExpressApplication;
let pool: Pool;
const logEntries: unknown[][] = [];
const capture = (...values: unknown[]) => {
  logEntries.push(values);
};

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}
function postLogin(email = userEmail, suppliedPassword = password) {
  return http().post(login).send({ email, password: suppliedPassword });
}
function claims(token: string) {
  return JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString(),
  ) as AuthContext & { iss: string; aud: string };
}
function signed(metadata: object, payload: object) {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const message = encode(metadata) + '.' + encode(payload);
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET de pruebas ausente');
  return (
    message +
    '.' +
    createHmac('sha256', Buffer.from(secret, 'base64url'))
      .update(message)
      .digest('base64url')
  );
}
function accessed(token: string) {
  return http()
    .get(guarded)
    .set('Authorization', 'Bearer ' + token);
}
function end(token: string) {
  return http()
    .post(logout)
    .set('Authorization', 'Bearer ' + token);
}

beforeAll(async () => {
  requireIsolatedDb();
  const fixture = await Test.createTestingModule({
    imports: [AppModule, TestAuthModule],
  }).compile();
  app = fixture.createNestApplication<NestExpressApplication>({
    bodyParser: false,
    logger: {
      log: capture,
      error: capture,
      warn: capture,
      debug: capture,
      verbose: capture,
    },
  });
  configureHttp(app);
  await app.init();
  pool = app.get(DatabaseService).getPool();
});

afterAll(async () => {
  await app?.close();
  const logs = JSON.stringify(logEntries);
  expect(logs).not.toContain(password);
  expect(logs).not.toContain('scrypt$v1$');
  expect(logs).not.toContain('eyJ');
  expect(logs).not.toContain('postgresql://');
});

describe('KAN-38 HTTP con PostgreSQL', () => {
  let credentials: { accessToken: string; user: { id: string } };

  it('validates JSON, required fields, email, password, type, encoding and size', async () => {
    for (const data of [
      {},
      { name: 'Test', email: 'bad', password },
      { name: 'Test', email: userEmail, password: 'short' },
      { name: 'Test', email: userEmail, password, role: 'ADMIN' },
    ]) {
      await http()
        .post(registration)
        .send(data)
        .expect(400)
        .expect('Cache-Control', 'no-store');
    }
    await http().post(registration).type('json').send('{bad').expect(400);
    await http().post(registration).type('text').send('text').expect(415);
    await http()
      .post(registration)
      .set('Content-Encoding', 'gzip')
      .send({ name: 'Test' })
      .expect(415);
    await http()
      .post(registration)
      .send({ extra: 'x'.repeat(256 * 1024) })
      .expect(413);
  });

  it('normalizes registration, hashes the password and handles concurrent duplicates', async () => {
    const results = await Promise.all(
      [' AUTH-TEST@example.org ', userEmail].map((email) =>
        http().post(registration).send({ name: ' Test ', email, password }),
      ),
    );
    expect(results.map(({ status }) => status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    const created = results.find(({ status }) => status === 201)!;
    const rejected = results.find(({ status }) => status === 409)!;
    expect(created.headers.location).toBeUndefined();
    expect(created.body).toEqual({
      id: expect.any(String),
      name: 'Test',
      email: userEmail,
      photo: null,
    });
    expect(rejected.body).toMatchObject({
      code: 'EMAIL_DUPLICATE',
      field: 'email',
    });
    const { rows } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM public.usuarios WHERE correo = $1',
      [userEmail],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].password_hash).toMatch(/^scrypt\$v1\$/);
    expect(rows[0].password_hash).not.toContain(password);
    await http()
      .post(registration)
      .send({ name: 'Test', email: userEmail, password })
      .expect(409);
  });

  it('uses identical errors for missing accounts, bad credentials and fixture markers', async () => {
    await pool.query(
      "INSERT INTO public.usuarios (nombre, correo, password_hash) VALUES ('Fixture', 'fixture@example.org', 'marker')",
    );
    const absent = await postLogin('absent@example.org').expect(401);
    const wrong = await postLogin(userEmail, 'wrong').expect(401);
    const fixture = await postLogin('fixture@example.org').expect(401);
    expect(absent.body).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(wrong.body).toEqual(absent.body);
    expect(fixture.body).toEqual(absent.body);
  });

  it('commits a session with the exact times and user in the JWT', async () => {
    const result = await postLogin(' AUTH-TEST@EXAMPLE.ORG ').expect(200);
    credentials = result.body as typeof credentials;
    const context = claims(credentials.accessToken);
    expect(result.body).toEqual({
      accessToken: expect.any(String),
      expiresIn: 3600,
      user: { id: context.sub, name: 'Test', email: userEmail, photo: null },
    });
    expect(context).toMatchObject({
      iss: 'taskcardflow',
      aud: 'taskcardflow-api',
      sub: credentials.user.id,
    });
    const {
      rows: [session],
    } = await pool.query<{
      id_usuario: string;
      creada_en: Date;
      expira_en: Date;
      revocada_en: null;
    }>('SELECT * FROM public.sesiones WHERE id_sesion = $1', [context.sid]);
    expect(session.id_usuario).toBe(context.sub);
    expect(session.creada_en.getTime()).toBe(context.iat * 1000);
    expect(session.expira_en.getTime()).toBe(context.exp * 1000);
    expect(session.revocada_en).toBeNull();
    await accessed(credentials.accessToken).expect(200, {
      userId: context.sub,
    });
  });

  it('rejects malformed or manipulated tokens and mismatched, missing or expired sessions', async () => {
    const token = credentials.accessToken;
    const context = claims(token);
    const [head, body, signature] = token.split('.');
    const hs256 = { alg: 'HS256' };
    await http().get(guarded).expect(401);
    for (const invalid of [
      'malformed',
      [
        head,
        body,
        (signature[0] === 'a' ? 'b' : 'a') + signature.slice(1),
      ].join('.'),
      signed({ alg: 'none' }, context),
      signed(hs256, { ...context, iss: 'other' }),
      signed(hs256, { ...context, aud: 'other' }),
      signed(hs256, { ...context, exp: context.iat, iat: context.iat - 3600 }),
      signed(hs256, { ...context, sid: randomUUID() }),
      signed(hs256, { ...context, sub: randomUUID() }),
      signed(hs256, { ...context, sid: 'invalid' }),
    ])
      await accessed(invalid).expect(401);

    const {
      rows: [expired],
    } = await pool.query<{ id_sesion: string }>(
      "INSERT INTO public.sesiones (id_usuario, creada_en, expira_en) VALUES ($1, now() - interval '2 hours', now() - interval '1 hour') RETURNING id_sesion",
      [context.sub],
    );
    await accessed(
      signed(hs256, { ...context, sid: expired.id_sesion }),
    ).expect(401);
  });

  it('serializes concurrent logout, preserves other sessions and rejects revoked tokens on the guard', async () => {
    const result = await postLogin().expect(200);
    const other = (result.body as { accessToken: string }).accessToken;
    const token = credentials.accessToken;
    await end(token)
      .send({ sessionId: claims(other).sid })
      .expect(400);
    const results = await Promise.all([end(token), end(token)]);
    expect(results.map(({ status, text }) => [status, text])).toEqual([
      [204, ''],
      [204, ''],
    ]);
    const {
      rows: [session],
    } = await pool.query<{ revocada_en: Date }>(
      'SELECT revocada_en FROM public.sesiones WHERE id_sesion = $1',
      [claims(token).sid],
    );
    expect(session.revocada_en).toBeInstanceOf(Date);
    await accessed(token).expect(401);
    await accessed(other).expect(200);
    await end('invalid').expect(401);
  });

  it('rejects a credential that changes after verification and before the account lock', async () => {
    const passwords = app.get(PasswordService);
    const verify = passwords.verify.bind(passwords);
    const spy = vi
      .spyOn(passwords, 'verify')
      .mockImplementationOnce(async (input, stored) => {
        const accepted = await verify(input, stored);
        await pool.query(
          'UPDATE public.usuarios SET password_hash = $1 WHERE id_usuario = $2',
          ['changed-fixture', credentials.user.id],
        );
        return accepted;
      });
    try {
      const before = await pool.query(
        'SELECT id_sesion FROM public.sesiones WHERE id_usuario = $1',
        [credentials.user.id],
      );
      await postLogin().expect(401);
      const after = await pool.query(
        'SELECT id_sesion FROM public.sesiones WHERE id_usuario = $1',
        [credentials.user.id],
      );
      expect(after.rowCount).toBe(before.rowCount);
      expect(pool.waitingCount).toBe(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('rate limits the source even when X-Forwarded-For changes', async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const result = await postLogin('nobody' + attempt + '@example.org').set(
        'X-Forwarded-For',
        '192.0.2.' + attempt,
      );
      if (result.status === 429) {
        expect(result.body).toMatchObject({ code: 'RATE_LIMITED' });
        expect(Number(result.headers['retry-after'])).toBeGreaterThan(0);
        return;
      }
      expect(result.status).toBe(401);
    }
    throw new Error('Se esperaba una respuesta 429');
  });

  it('returns a generic 503 on a session lock timeout and rolls back', async () => {
    // Even an idempotent logout must acquire the exclusive session lock.
    const token = credentials.accessToken;
    const context = claims(token);
    const blocker = await pool.connect();
    try {
      await blocker.query('BEGIN');
      await blocker.query(
        'SELECT 1 FROM public.sesiones WHERE id_sesion = $1 FOR UPDATE',
        [context.sid],
      );
      await end(token).expect(503, {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Servicio temporalmente no disponible',
      });
    } finally {
      await blocker.query('ROLLBACK');
      blocker.release();
    }
    await end(token).expect(204);
    expect(pool.idleCount).toBe(pool.totalCount);
  }, 10_000);

  it('retains the infrastructure root and allows Angular CORS preflight', async () => {
    await http().get('/').expect(200, 'Hello World!');
    await http()
      .options(login)
      .set('Origin', 'http://localhost:4200')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204)
      .expect('Access-Control-Allow-Origin', 'http://localhost:4200');
  });
});
