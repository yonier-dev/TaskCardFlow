import sharp from 'sharp';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { PasswordService } from '../src/auth/password.service.js';
import type { AuthContext } from '../src/auth/token.service.js';
import { DatabaseService } from '../src/database/database.service.js';
import { configureHttp } from '../src/http.js';
import { requireIsolatedDb } from './require-isolated-db.js';

const api = '/api/v1';
const me = api + '/usuarios/me';
const passwordRoute = me + '/password';
const password = 'Clave-KAN41-2026';
const png1x1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const photo = 'data:image/png;base64,' + png1x1;

const mainEmail = 'kan41-main@example.org';
const renamedEmail = 'kan41-main-renamed@example.org';
const otherEmail = 'kan41-other@example.org';
const passwordEmail = 'kan41-password@example.org';
const raceEmail = 'kan41-race@example.org';

interface Session {
  token: string;
  userId: string;
}

let app: NestExpressApplication;
let pool: Pool;
let main: Session;
let mainOther: Session;
let passwordUser: Session;
let passwordOther: Session;
let raceUser: Session;

function http() {
  return request(app.getHttpServer() as Parameters<typeof request>[0]);
}

function bearer(token: string) {
  return 'Bearer ' + token;
}

function claims(token: string): AuthContext {
  return JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString(),
  ) as AuthContext;
}

async function register(email: string, name: string) {
  const { body } = await http()
    .post(api + '/auth/registro')
    .send({ name, email, password })
    .expect(201);
  return body as { id: string; name: string; email: string; photo: null };
}

async function login(email: string, supplied = password) {
  const { body } = await http()
    .post(api + '/auth/login')
    .send({ email, password: supplied })
    .expect(200);
  const result = body as {
    accessToken: string;
    user: { id: string; name: string; email: string; photo: null };
  };
  return { token: result.accessToken, userId: result.user.id };
}

async function sessionRevoked(id: string): Promise<boolean> {
  const {
    rows: [row],
  } = await pool.query<{ revocada_en: Date | null }>(
    'SELECT revocada_en FROM public.sesiones WHERE id_sesion = $1',
    [id],
  );
  return row.revocada_en !== null;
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
  await app.listen(0, '127.0.0.1');
  pool = app.get(DatabaseService).getPool();

  const mainAccount = await register(mainEmail, 'KAN41 Principal');
  main = await login(mainEmail);
  mainOther = await login(mainEmail);
  expect(main.userId).toBe(mainAccount.id);

  await register(otherEmail, 'KAN41 Duplicado');

  const passwordAccount = await register(passwordEmail, 'KAN41 Clave');
  passwordUser = await login(passwordEmail);
  passwordOther = await login(passwordEmail);
  expect(passwordUser.userId).toBe(passwordAccount.id);

  const raceAccount = await register(raceEmail, 'KAN41 Carrera');
  raceUser = await login(raceEmail);
  expect(raceUser.userId).toBe(raceAccount.id);
});

afterAll(async () => {
  await app?.close();
});

describe('KAN-41 perfil de usuario', () => {
  it('exige sesión y rechaza cuerpos, consultas y campos fuera del contrato', async () => {
    await http()
      .get(me)
      .expect(401)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'UNAUTHENTICATED' }),
      );
    await http().patch(me).send({ name: 'X' }).expect(401);
    await http()
      .patch(passwordRoute)
      .send({
        currentPassword: password,
        newPassword: 'Nueva-KAN41-2026',
        confirmPassword: 'Nueva-KAN41-2026',
      })
      .expect(401);

    await http()
      .get(me)
      .set('Authorization', bearer(main.token))
      .send({ ignored: true })
      .expect(400);
    await http()
      .get(me + '?trace=1')
      .set('Authorization', bearer(main.token))
      .expect(400);

    for (const body of [
      {},
      { name: '' },
      { name: null },
      { email: 'no-es-correo' },
      { name: 'Ana', role: 'ADMIN' },
      { currentPassword: password },
      { photo: 'https://example.org/photo.png' },
      { photo: 'data:image/svg+xml;base64,PHN2Zy8+' },
      { photo: 'data:image/png;base64,' + png1x1 + ' ' },
    ]) {
      await http()
        .patch(me)
        .set('Authorization', bearer(main.token))
        .send(body)
        .expect(400)
        .expect('Cache-Control', 'no-store');
    }

    for (const body of [
      {},
      {
        currentPassword: password,
        newPassword: 'Nueva-KAN41-2026',
      },
      {
        currentPassword: password,
        newPassword: 'Nueva-KAN41-2026',
        confirmPassword: 'Otra-KAN41-2026',
      },
      {
        currentPassword: password,
        newPassword: 'corta',
        confirmPassword: 'corta',
      },
      {
        currentPassword: password,
        newPassword: 'Nueva-KAN41-2026',
        confirmPassword: 'Nueva-KAN41-2026',
        extra: true,
      },
    ]) {
      await http()
        .patch(passwordRoute)
        .set('Authorization', bearer(main.token))
        .send(body)
        .expect(400);
    }
  });

  it('devuelve el perfil propio exacto sin exponer credenciales', async () => {
    const result = await http()
      .get(me)
      .set('Authorization', bearer(main.token))
      .expect(200)
      .expect('Cache-Control', 'no-store');
    expect(result.body).toEqual({
      id: main.userId,
      name: 'KAN41 Principal',
      email: mainEmail,
      photo: null,
    });
    expect(result.text).not.toContain('password');
    expect(result.text).not.toContain('scrypt$v1$');
  });

  it('actualiza nombre y foto sin revocar sesiones y distingue null de omisión', async () => {
    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ name: '  KAN41 Renombrado  ' })
      .expect(200)
      .expect({
        id: main.userId,
        name: 'KAN41 Renombrado',
        email: mainEmail,
        photo: null,
      });
    await http()
      .get(me)
      .set('Authorization', bearer(mainOther.token))
      .expect(200)
      .expect(({ body }) => {
        expect((body as { name: string }).name).toBe('KAN41 Renombrado');
      });

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ photo })
      .expect(200)
      .expect({
        id: main.userId,
        name: 'KAN41 Renombrado',
        email: mainEmail,
        photo,
      });

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ name: 'KAN41 Renombrado' })
      .expect(200)
      .expect(({ body }) => {
        expect((body as { photo: string }).photo).toBe(photo);
      });

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ photo: null })
      .expect(200)
      .expect({
        id: main.userId,
        name: 'KAN41 Renombrado',
        email: mainEmail,
        photo: null,
      });
  });

  it('rechaza la credencial actual sobrante y exige reautenticación para cambiar el correo', async () => {
    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ email: mainEmail, currentPassword: password })
      .expect(400)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          code: 'VALIDATION_ERROR',
          field: 'currentPassword',
        }),
      );

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ email: renamedEmail })
      .expect(400)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          code: 'VALIDATION_ERROR',
          field: 'currentPassword',
        }),
      );

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ email: renamedEmail, currentPassword: 'Incorrecta-KAN41' })
      .expect(403)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          code: 'CURRENT_PASSWORD_INVALID',
          field: 'currentPassword',
        }),
      );
    expect(await sessionRevoked(claims(mainOther.token).sid)).toBe(false);

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ email: otherEmail, currentPassword: password })
      .expect(409)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'EMAIL_DUPLICATE', field: 'email' }),
      );
  });

  it('cambia el correo con la credencial actual y revoca solo las otras sesiones', async () => {
    const result = await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({
        email: ' ' + renamedEmail.toUpperCase() + ' ',
        currentPassword: password,
      })
      .expect(200);
    expect(result.body).toEqual({
      id: main.userId,
      name: 'KAN41 Renombrado',
      email: renamedEmail,
      photo: null,
    });

    await http()
      .get(me)
      .set('Authorization', bearer(main.token))
      .expect(200)
      .expect(({ body }) => {
        expect((body as { email: string }).email).toBe(renamedEmail);
      });
    await http()
      .get(me)
      .set('Authorization', bearer(mainOther.token))
      .expect(401)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'UNAUTHENTICATED' }),
      );

    expect(await sessionRevoked(claims(main.token).sid)).toBe(false);
    expect(await sessionRevoked(claims(mainOther.token).sid)).toBe(true);
    await http()
      .post(api + '/auth/login')
      .send({ email: mainEmail, password })
      .expect(401);
    const renewed = await login(renamedEmail);
    expect(renewed.userId).toBe(main.userId);
  });

  it('cambia la contraseña, revoca todas las sesiones y exige la nueva credencial', async () => {
    const newPassword = 'Nueva-KAN41-2026';
    const {
      rows: [before],
    } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM public.usuarios WHERE id_usuario = $1',
      [passwordUser.userId],
    );

    await http()
      .patch(passwordRoute)
      .set('Authorization', bearer(passwordUser.token))
      .send({
        currentPassword: 'Incorrecta-KAN41',
        newPassword,
        confirmPassword: newPassword,
      })
      .expect(403)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          code: 'CURRENT_PASSWORD_INVALID',
          field: 'currentPassword',
        }),
      );

    const empty = await http()
      .patch(passwordRoute)
      .set('Authorization', bearer(passwordUser.token))
      .send({
        currentPassword: password,
        newPassword,
        confirmPassword: newPassword,
      })
      .expect(204);
    expect(empty.text).toBe('');

    await http()
      .get(me)
      .set('Authorization', bearer(passwordUser.token))
      .expect(401);
    await http()
      .get(me)
      .set('Authorization', bearer(passwordOther.token))
      .expect(401);
    expect(await sessionRevoked(claims(passwordUser.token).sid)).toBe(true);
    expect(await sessionRevoked(claims(passwordOther.token).sid)).toBe(true);

    await http()
      .post(api + '/auth/login')
      .send({ email: passwordEmail, password })
      .expect(401);
    const renewed = await login(passwordEmail, newPassword);
    expect(renewed.userId).toBe(passwordUser.userId);

    const {
      rows: [after],
    } = await pool.query<{ password_hash: string }>(
      'SELECT password_hash FROM public.usuarios WHERE id_usuario = $1',
      [passwordUser.userId],
    );
    expect(after.password_hash).not.toBe(before.password_hash);
    expect(after.password_hash).toMatch(/^scrypt\$v1\$/);
    expect(after.password_hash).not.toContain(newPassword);
  });

  it('aplica 3 MiB al PATCH de perfil, 256 KiB al resto y 415 sin compresión', async () => {
    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({ photo: 'A'.repeat(3 * 1024 * 1024) })
      .expect(413)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'BODY_TOO_LARGE' }),
      );

    await http()
      .patch(passwordRoute)
      .set('Authorization', bearer(main.token))
      .send({ currentPassword: 'x'.repeat(300 * 1024) })
      .expect(413)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'BODY_TOO_LARGE' }),
      );

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .set('Content-Encoding', 'gzip')
      .send({ name: 'Comprimido' })
      .expect(415)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'UNSUPPORTED_MEDIA_TYPE' }),
      );

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .type('text')
      .send('texto')
      .expect(415);

    await http()
      .patch(me)
      .set('Authorization', bearer(main.token))
      .send({
        photo:
          'data:image/png;base64,' + Buffer.alloc(2_097_153).toString('base64'),
      })
      .expect(413)
      .expect(({ body }) =>
        expect(body).toMatchObject({ code: 'BODY_TOO_LARGE' }),
      );
  });

  it('rechaza una credencial que cambia entre la verificación y el bloqueo', async () => {
    const passwords = app.get(PasswordService);
    const verify = passwords.verify.bind(passwords);
    const spy = vi
      .spyOn(passwords, 'verify')
      .mockImplementationOnce(async (input, stored) => {
        const accepted = await verify(input, stored);
        await pool.query(
          'UPDATE public.usuarios SET password_hash = $1 WHERE id_usuario = $2',
          ['changed-fixture', raceUser.userId],
        );
        return accepted;
      });

    try {
      await http()
        .patch(me)
        .set('Authorization', bearer(raceUser.token))
        .send({
          email: 'kan41-race-renamed@example.org',
          currentPassword: password,
        })
        .expect(403)
        .expect(({ body }) =>
          expect(body).toMatchObject({ code: 'CURRENT_PASSWORD_INVALID' }),
        );

      const {
        rows: [account],
      } = await pool.query<{ correo: string }>(
        'SELECT correo FROM public.usuarios WHERE id_usuario = $1',
        [raceUser.userId],
      );
      expect(account.correo).toBe(raceEmail);
    } finally {
      spy.mockRestore();
    }
  });
});

it('devuelve el correo equivalente sin UPDATE ni revocación y aplica los demás campos', async () => {
  const auth = bearer(main.token);
  const current = (await http().get(me).set('Authorization', auth).expect(200))
    .body as { email: string };
  const equivalent = '  ' + current.email.toUpperCase() + '  ';
  const parallel = await login(current.email);
  const snapshot = () =>
    pool.query<{ version: string }>(
      'SELECT xmin::text AS version FROM usuarios WHERE id_usuario = $1',
      [main.userId],
    );
  const before = await snapshot();
  await http()
    .patch(me)
    .set('Authorization', auth)
    .send({ email: equivalent })
    .expect(200, current);
  expect((await snapshot()).rows).toEqual(before.rows);
  await http()
    .patch(me)
    .set('Authorization', auth)
    .send({ email: equivalent, name: 'Nombre junto al correo equivalente' })
    .expect(200, { ...current, name: 'Nombre junto al correo equivalente' });
  expect(await sessionRevoked(claims(main.token).sid)).toBe(false);
  expect(await sessionRevoked(claims(parallel.token).sid)).toBe(false);
});

it('rechaza una foto JPEG con flujo incompleto y conserva el perfil y la sesión', async () => {
  const auth = bearer(main.token);
  const before = (await http().get(me).set('Authorization', auth).expect(200))
    .body as object;
  const image = await sharp({
    create: { width: 16, height: 16, channels: 3, background: '#123456' },
  })
    .jpeg()
    .toBuffer();
  const scan = image.indexOf(Buffer.from([0xff, 0xda]));
  const endOfHeader = scan + 2 + image.readUInt16BE(scan + 2);
  const malformed = Buffer.concat([
    image.subarray(0, endOfHeader),
    image.subarray(-2),
  ]);
  await http()
    .patch(me)
    .set('Authorization', auth)
    .send({
      name: 'No se debe guardar',
      photo: 'data:image/jpeg;base64,' + malformed.toString('base64'),
    })
    .expect(400)
    .expect(({ body }) =>
      expect(body).toMatchObject({ code: 'VALIDATION_ERROR', field: 'photo' }),
    );
  await http().get(me).set('Authorization', auth).expect(200, before);
});

it('distingue ambos límites antes del decode también sin Content-Length', async () => {
  const auth = bearer(main.token);
  const current = (await http().get(me).set('Authorization', auth).expect(200))
    .body as { email: string };
  const json = JSON.stringify({ email: current.email });
  const origin = await app.getUrl();
  const chunked = (path: string, size: number) =>
    fetch(origin + path, {
      method: 'PATCH',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(Buffer.from(json));
          for (let remaining = size - Buffer.byteLength(json); remaining > 0;) {
            const length = Math.min(16384, remaining);
            controller.enqueue(Buffer.alloc(length, 32));
            remaining -= length;
          }
          controller.close();
        },
      }),
      duplex: 'half',
    } as RequestInit & { duplex: 'half' });

  for (const [path, bytes, status] of [
    [me, 3 * 1024 * 1024, 200],
    [me, 3 * 1024 * 1024 + 1, 413],
    [passwordRoute, 256 * 1024, 400],
    [passwordRoute, 256 * 1024 + 1, 413],
  ] as const) {
    const response = await chunked(path, bytes);
    expect(response.status, path + ' ' + bytes).toBe(status);
    const result = await response.json();
    if (status === 413)
      expect(result).toMatchObject({ code: 'BODY_TOO_LARGE' });
    if (status === 200) expect(result).toEqual(current);
  }
});
