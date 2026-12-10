import '@angular/compiler';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse, HttpResponse, type HttpRequest } from '@angular/common/http';
import { createEnvironmentInjector } from '@angular/core';
import { firstValueFrom, Observable, Subject } from 'rxjs';
import { AUTH_MODE } from '../../src/app/core/auth/auth.models';
import { Profile } from '../../src/app/features/profile/profile';
import { AuthHttp, RestAuth } from '../../src/app/core/auth/auth-http';
import { Session } from '../../src/app/core/auth/session';
import { API_BASE_URL } from '../../src/app/core/http/api-url';
import { authInterceptor, PROTECTED_API } from '../../src/app/core/http/auth.interceptor';
import { ProfileRest } from '../../src/app/features/profile/profile-rest';
import { profilePatch, validPassword } from '../../src/app/features/profile/profile.dto';

const user = { id: '12345678-1234-1234-1234-123456789abc', name: 'Perfil', email: 'profile@example.test', photo: null };
const photo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWMwCasAAAHEAQMO4IU8AAAAAElFTkSuQmCC';
const origin = 'http://127.0.0.1:' + (process.env['KAN33_FIXTURE_PORT'] ?? '3000');
const base = origin + '/api/v1';
const credentials = { currentPassword: ' Actual 123 ', newPassword: 'Nueva 456', confirmPassword: 'Nueva 456' };

function client(t: TestContext, connected = false) {
  const requests: { sent: HttpRequest<unknown>; reply: Subject<HttpResponse<unknown>> }[] = [];
  let dropPasswordResponse = false;
  const injector = createEnvironmentInjector([
    Session, ProfileRest, AuthHttp, RestAuth,
    { provide: AUTH_MODE, useValue: 'rest' },
    { provide: DOCUMENT, useValue: { baseURI: 'http://localhost:4200/', defaultView: new EventTarget() } },
    { provide: API_BASE_URL, useValue: base },
    { provide: HttpClient, useFactory: () => new HttpClient({
      handle: (request) => injector.runInContext(() => authInterceptor(request, (sent) => {
        const reply = new Subject<HttpResponse<unknown>>();
        requests.push({ sent, reply });
        if (!connected) return reply;
        return new Observable((subscriber) => {
          const controller = new AbortController();
          const headers = new Headers();
          for (const key of sent.headers.keys()) headers.set(key, sent.headers.get(key)!);
          const contentType = sent.detectContentTypeHeader();
          if (contentType) headers.set('Content-Type', contentType);
          void fetch(sent.url, {
            method: sent.method, headers, body: sent.serializeBody() as string | null,
            signal: controller.signal, redirect: 'error',
          }).then(async (response) => {
            const text = await response.text();
            const body = text && (sent.responseType === 'json' || !response.ok) ? JSON.parse(text) : text || null;
            if (!response.ok) throw new HttpErrorResponse({ status: response.status, error: body });
            if (dropPasswordResponse && sent.url.endsWith('/password') && response.status === 204) {
              dropPasswordResponse = false;
              throw new HttpErrorResponse({ status: 0 });
            }
            subscriber.next(new HttpResponse({ status: response.status, body }));
            subscriber.complete();
          }).catch((error) => subscriber.error(error));
          return () => controller.abort();
        });
      })),
    }) },
  ], null);
  t.after(() => injector.destroy());
  const session = injector.get(Session);
  return {
    requests, session, profile: injector.get(ProfileRest), auth: injector.get(RestAuth),
    readBoards: () => firstValueFrom(injector.get(HttpClient).get(base + '/tableros', {
      context: new HttpContext().set(PROTECTED_API, true),
    })),
    dialog: () => injector.runInContext(() => new Profile()),
    losePasswordReply: () => { dropPasswordResponse = true; },
    login: (token = 'test.jwt.first') => session.establish(session.beginLogin(), { token, user, expiresIn: 3600 }),
    accept: (index: number, body: unknown, status = 200) =>
      requests[index]!.reply.next(new HttpResponse({ status, body })),
    reject: (index: number, status: number, code?: string) =>
      requests[index]!.reply.error(new HttpErrorResponse({ status, error: { code, message: 'fixture' } })),
  };
}

test('EP-05 envía cambios canónicos y distingue foto omitida de eliminación', () => {
  assert.deepEqual(profilePatch(user, { ...user, email: ' PROFILE@Example.test ' }, 'ignorada'), {});
  assert.deepEqual(profilePatch(user, { ...user, name: ' Otro ' }, 'ignorada'), { name: 'Otro' });
  assert.deepEqual(profilePatch({ ...user, photo }, { ...user, email: ' Otro@Example.test ' }, ' Exacta '),
    { email: 'otro@example.test', currentPassword: ' Exacta ', photo: null });
});

test('EP-05/06 valida credenciales sin trim y cuenta puntos de código', () => {
  assert.equal(validPassword(' ', 1), true);
  assert.equal(validPassword('1234567', 8), false);
  assert.equal(validPassword('🔑'.repeat(128), 8), true);
  assert.equal(validPassword('🔑'.repeat(129), 8), false);
  assert.equal(validPassword('password\0', 8), false);
  assert.equal(validPassword('password\uD800', 8), false);
});

test('EP-04/05 usan bearer y publican identidad confirmada en la misma generación', async (t) => {
  const c = client(t);
  c.login();
  const generation = c.session.currentGeneration();
  const load = c.profile.load();
  const sent = c.requests[0]!.sent;
  assert.equal(sent.method, 'GET');
  assert.equal(sent.url, base + '/usuarios/me');
  assert.equal(sent.body, null);
  assert.equal(sent.headers.get('Authorization'), 'Bearer test.jwt.first');
  c.accept(0, user);
  assert.deepEqual(await load, user);
  const save = c.profile.update({ name: 'Otro', photo });
  assert.deepEqual(await c.profile.update({ name: 'Duplicado' }), { kind: 'cancelled' });
  assert.deepEqual(c.requests[1]!.sent.body, { name: 'Otro', photo });
  c.accept(1, { ...user, name: 'Otro', photo });
  assert.equal((await save).kind, 'saved');
  assert.deepEqual(c.session.user(), { ...user, name: 'Otro', photo });
  assert.equal(c.session.currentGeneration(), generation);
  assert.equal(c.requests.length, 2);
});

test('EP-05/06 preservan sesión y propagan rechazos contractuales', async (t) => {
  const c = client(t);
  c.login();
  for (const [i, [status, code]] of [[403, 'CURRENT_PASSWORD_INVALID'], [409, 'EMAIL_DUPLICATE'],
    [400, 'VALIDATION_ERROR'], [413, 'BODY_TOO_LARGE'], [429, 'RATE_LIMITED']].entries()) {
    const save = c.profile.update({ email: 'new@example.test', currentPassword: credentials.currentPassword });
    c.reject(i, status as number, code as string);
    await assert.rejects(save, (error) => error instanceof HttpErrorResponse && error.status === status);
    assert.deepEqual(c.session.user(), user);
  }
  const password = c.profile.changePassword(credentials);
  c.reject(5, 403, 'CURRENT_PASSWORD_INVALID');
  await assert.rejects(password, (error) => error instanceof HttpErrorResponse && error.status === 403);
  assert.deepEqual(c.session.user(), user);
  assert.equal(c.requests.length, 6);
});

test('Una lectura tardía no cambia la identidad de un login posterior', async (t) => {
  const c = client(t);
  c.login();
  const old = c.profile.load();
  c.login('test.jwt.new');
  const fresh = c.profile.load();
  c.accept(1, { ...user, name: 'Vigente' });
  await fresh;
  c.accept(0, { ...user, name: 'Obsoleto' });
  assert.equal(await old, null);
  assert.equal(c.session.user()?.name, 'Vigente');
});

test('EP-06 confirma 204 sin JSON y retira la sesión con aviso de login', async (t) => {
  const c = client(t);
  c.login();
  const save = c.profile.changePassword(credentials);
  assert.equal(c.requests[0]!.sent.url, base + '/usuarios/me/password');
  assert.equal(c.requests[0]!.sent.responseType, 'text');
  assert.deepEqual(c.requests[0]!.sent.body, credentials);
  c.accept(0, null, 204);
  await save;
  assert.equal(c.session.credential(), null);
  assert.equal(c.session.notice(), 'passwordChanged');
});

test('Un 401 protegido anterior al 204 de EP-06 limpia el token y conserva la confirmación del cambio', async (t) => {
  const c = client(t);
  c.login();
  const save = c.profile.changePassword(credentials);
  const read = c.readBoards();
  c.reject(1, 401);
  await assert.rejects(read);
  assert.equal(c.session.credential(), null);
  assert.equal(c.session.notice(), 'expired');
  assert.equal(c.session.passwordChangePending(), true);

  c.accept(0, null, 204);
  assert.equal(await save, 'confirmed');
  assert.equal(c.session.notice(), 'passwordChanged');
  assert.equal(c.session.passwordChangePending(), false);
  assert.deepEqual(c.requests.map(({ sent }) => sent.method), ['PATCH', 'GET']);
});

test('El 204 anterior no afecta un login nuevo, pendiente o establecido', async (t) => {
  for (const established of [false, true]) {
    const c = client(t);
    c.login();
    const save = c.profile.changePassword(credentials);
    const read = c.readBoards();
    c.reject(1, 401);
    await assert.rejects(read);
    const attempt = c.session.beginLogin();
    const next = { token: 'test.jwt.new', user, expiresIn: 3600 };
    if (established) assert.equal(c.session.establish(attempt, next), true);
    c.accept(0, null, 204);
    assert.equal(await save, undefined);
    assert.equal(c.session.notice(), null);
    if (!established) assert.equal(c.session.establish(attempt, next), true);
    assert.equal(c.session.credential()?.token, next.token);
  }
});

test('EP-05/06 reconcilian respuesta incierta con EP-04 sin repetir PATCH', async (t) => {
  const c = client(t);
  c.login();
  const nextUser = { ...user, email: 'updated@example.test' };
  const update = c.profile.update({ email: nextUser.email, currentPassword: credentials.currentPassword });
  c.reject(0, 0);
  await new Promise<void>((resolve) => setImmediate(resolve));
  c.accept(1, nextUser);
  assert.deepEqual(await update, { kind: 'uncertain', user: nextUser });
  assert.deepEqual(c.session.user(), nextUser);

  const active = c.profile.changePassword(credentials);
  c.reject(2, 503);
  await new Promise<void>((resolve) => setImmediate(resolve));
  c.accept(3, nextUser);
  assert.equal(await active, 'uncertain');
  assert.deepEqual(c.session.user(), nextUser);

  const revoked = c.profile.changePassword(credentials);
  c.reject(4, 0);
  await new Promise<void>((resolve) => setImmediate(resolve));
  c.reject(5, 401);
  await revoked;
  assert.equal(c.session.credential(), null);
  assert.equal(c.session.notice(), 'passwordChangeUnconfirmed');
  assert.deepEqual(c.requests.map(({ sent }) => sent.method), ['PATCH', 'GET', 'PATCH', 'GET', 'PATCH', 'GET']);
});

test('El formulario de perfil valida, muestra errores por campo y conserva el borrador', async (t) => {
  const c = client(t);
  c.login();
  const dialog = c.dialog();
  const load = dialog.load();
  assert.equal(dialog.loading(), true);
  c.accept(0, user);
  await load;
  assert.equal(dialog.ready(), true);
  assert.equal(dialog.loading(), false);

  let focused = '';
  const form = { querySelector: (selector: string) => ({ focus: () => { focused = selector; } }) } as unknown as HTMLFormElement;
  dialog.form.setValue({ name: ' Borrador ', email: ' PROFILE@EXAMPLE.TEST ' });
  assert.equal(dialog.emailChanged(), false);
  dialog.form.controls.email.setValue('cambio@example.test');
  assert.equal(dialog.emailChanged(), true);
  await dialog.saveProfile(form);
  assert.match(dialog.emailPasswordError(), /contraseña actual/);
  assert.equal(focused, '#profile-current-password');
  assert.equal(c.requests.length, 1);

  dialog.emailPassword.setValue(' Contraseña ');
  dialog.photo.set(photo);
  const save = dialog.saveProfile(form);
  assert.equal(dialog.pending(), true);
  await dialog.saveProfile(form);
  c.reject(1, 409, 'EMAIL_DUPLICATE');
  await save;
  assert.equal(focused, '#profile-email');
  assert.equal(dialog.duplicateEmail(), true);
  assert.equal(dialog.pending(), false);
  assert.equal(dialog.photo(), photo);
  assert.deepEqual(dialog.form.getRawValue(), { name: 'Borrador', email: 'cambio@example.test' });
  assert.equal(c.requests.length, 2);

  const retry = dialog.saveProfile(form);
  c.reject(2, 403, 'CURRENT_PASSWORD_INVALID');
  await retry;
  assert.equal(focused, '#profile-current-password');
  assert.match(dialog.emailPasswordError(), /incorrecta/);
  assert.equal(dialog.photo(), photo);
  assert.deepEqual(c.session.user(), user);

  const invalidPhoto = dialog.saveProfile(form);
  c.reject(3, 413, 'BODY_TOO_LARGE');
  await invalidPhoto;
  assert.match(dialog.photoError(), /tamaño permitido/);
  assert.equal(dialog.photo(), photo);
  dialog.removePhoto();
  assert.equal(dialog.photo(), null);
});

test('El formulario de contraseña enfoca confirmación, evita envíos inválidos y conserva datos ante 403', async (t) => {
  const c = client(t);
  c.login();
  const dialog = c.dialog();
  let focused = '';
  const form = {
    querySelector: (selector: string) => selector === 'input.ng-invalid' ? null : { focus: () => { focused = selector; } },
  } as unknown as HTMLFormElement;
  dialog.passwordForm.setValue({ current: ' Una clave ', next: 'Nueva válida', confirmation: 'Otra confirmación' });
  await dialog.savePassword(form);
  assert.equal(c.requests.length, 0);
  assert.equal(focused, '#confirm-password');
  dialog.passwordForm.controls.confirmation.setValue('Nueva válida');
  const pending = dialog.savePassword(form);
  assert.equal(dialog.pending(), true);
  c.reject(0, 403, 'CURRENT_PASSWORD_INVALID');
  await pending;
  assert.equal(focused, '#current-password');
  assert.match(dialog.passwordError(), /incorrecta/);
  assert.equal(dialog.passwordForm.controls.next.value, 'Nueva válida');
  assert.equal(dialog.pending(), false);
  assert.deepEqual(c.session.user(), user);
  dialog.reset();
  assert.equal(dialog.passwordForm.controls.current.value, '');
});

test('ST04 conectado con cuentas ficticias y PostgreSQL aislado', {
  skip: process.env['KAN33_ST04_CONNECTED'] !== '1',
}, async (t) => {
  const marker = await fetch(origin + '/__kan33_fixture', { redirect: 'error' });
  assert.deepEqual(await marker.json(), { fixture: 'kan33-local', database: 'kan33_isolated' });
  const [current, parallel, other] = Array.from({ length: 3 }, () => client(t, true));
  const signal = new AbortController().signal;
  const name = 'Perfil ficticio';
  const email = 'st04-' + randomUUID() + '@example.test';
  const otherEmail = 'st04-' + randomUUID() + '@example.test';
  const nextEmail = 'st04-' + randomUUID() + '@example.test';
  const password = credentials.currentPassword;
  assert.equal(await current.auth.register({ name, email, password }, signal), 'success');
  assert.equal(await other.auth.register({ name, email: otherEmail, password }, signal), 'success');
  assert.equal(await current.auth.login({ email, password }, signal), 'success');
  assert.equal(await parallel.auth.login({ email, password }, signal), 'success');
  assert.equal(await other.auth.login({ email: otherEmail, password }, signal), 'success');
  const initial = (await current.profile.load())!;
  assert.equal(initial.email, email);
  assert.notEqual((await other.profile.load())?.id, initial.id);
  assert.equal((await current.profile.update({ name: 'Otro nombre', photo })).kind, 'saved');
  assert.equal((await parallel.profile.load())?.photo, photo);
  assert.equal((await current.profile.update({ photo: null })).kind, 'saved');
  assert.equal((await parallel.profile.load())?.photo, null);
  await assert.rejects(current.profile.update({ photo: 'data:image/png;base64,YQ==' }),
    (error) => error instanceof HttpErrorResponse && error.status === 400);
  await assert.rejects(current.profile.update({ email: otherEmail, currentPassword: password }),
    (error) => error instanceof HttpErrorResponse && error.status === 409);
  await assert.rejects(current.profile.update({ email: nextEmail, currentPassword: 'incorrecta' }),
    (error) => error instanceof HttpErrorResponse && error.status === 403);
  assert.equal((await parallel.profile.load())?.email, email);
  assert.equal((await current.profile.update({ email: nextEmail, currentPassword: password })).kind, 'saved');
  assert.equal(current.session.user()?.id, initial.id);
  assert.equal((await current.profile.load())?.email, nextEmail);
  assert.equal(await parallel.profile.load(), null);
  assert.equal(parallel.session.credential(), null);
  assert.equal(await parallel.auth.login({ email: nextEmail, password }, signal), 'success');

  current.losePasswordReply();
  await current.profile.changePassword(credentials);
  assert.equal(current.session.notice(), 'passwordChangeUnconfirmed');
  assert.equal(await parallel.profile.load(), null);
  assert.equal(await current.auth.login({ email: nextEmail, password: credentials.newPassword }, signal), 'success');
  assert.equal((await other.profile.load())?.email, otherEmail);
});
