import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse, HttpHeaders, HttpRequest, HttpResponse } from '@angular/common/http';
import { createEnvironmentInjector } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom, Subject } from 'rxjs';
import { requireActiveBoard } from '../../src/app/core/active-board.guard';
import { requireSession } from '../../src/app/core/auth.guard';
import { AuthHttp, RestAuth } from '../../src/app/core/auth/auth-http';
import { AUTH_ACTIONS, AUTH_MODE } from '../../src/app/core/auth/auth.models';
import { Session } from '../../src/app/core/auth/session';
import { classifyApiError } from '../../src/app/core/http/api-error';
import { API_BASE_URL } from '../../src/app/core/http/api-url';
import { authInterceptor, PROTECTED_API } from '../../src/app/core/http/auth.interceptor';
import { Auth } from '../../src/app/features/auth/auth';
import { AuthMock } from '../../src/app/mocks/auth.mock';
import { BoardsMock } from '../../src/app/mocks/boards.mock';

const base = 'http://localhost:3000/api/v1';
const user = { id: '12345678-1234-1234-1234-123456789abc', email: 'fixture@example.test', name: 'Fixture', photo: null };
const token = 'test.jwt.old';
const loginDto = { user, accessToken: token, expiresIn: 3600 };
const input = { email: '  Fixture@Example.test  ', password: ' fixture pass ' };

function setup(t, { mode = 'rest', registering = false, apiBase = base } = {}) {
  const requests: { request: HttpRequest<unknown>; reply: Subject<HttpResponse<unknown>> }[] = [];
  const navigation: { url: string; extras: unknown }[] = [];
  const window = new EventTarget();
  const mock = { user: () => user };
  const router = {
    createUrlTree: (path: string[]) => path.join('/'),
    currentNavigation: () => null,
    navigateByUrl: async (url: string, extras: unknown) => { navigation.push({ url, extras }); return true; },
  };
  const injector = createEnvironmentInjector([
    Session, AuthHttp, RestAuth,
    { provide: DOCUMENT, useValue: { baseURI: 'http://localhost:4200/', defaultView: window } },
    { provide: API_BASE_URL, useValue: apiBase },
    { provide: AUTH_MODE, useValue: mode },
    { provide: AUTH_ACTIONS, useExisting: RestAuth },
    { provide: Router, useValue: router },
    { provide: ActivatedRoute, useValue: { snapshot: { data: { registration: registering } } } },
    { provide: AuthMock, useFactory: () => { assert.equal(mode, 'demo'); return mock; } },
    { provide: BoardsMock, useFactory: () => { throw new Error('No debe consultarse el mock de tableros.'); } },
    { provide: HttpClient, useFactory: () => new HttpClient({
      handle: (request) => injector.runInContext(() => authInterceptor(request, (sent) => {
        const reply = new Subject<HttpResponse<unknown>>();
        requests.push({ request: sent, reply });
        return reply;
      })),
    }) },
  ], null);
  t.after(() => injector.destroy());
  const session = injector.get(Session);
  function respond(index: number, status: number, body: unknown = null) {
    const { reply } = requests[index];
    reply.next(new HttpResponse({ status, body }));
    reply.complete();
  }
  function fail(index: number, status: number, code: string, headers?: HttpHeaders) {
    requests[index].reply.error(new HttpErrorResponse({ status, headers, error: { code, message: 'detalle interno' } }));
  }
  function login(signal = new AbortController().signal) { return injector.get(RestAuth).login(input, signal); }
  function establish(currentToken = token) {
    assert.equal(session.establish(session.beginLogin(), { user, token: currentToken, expiresIn: 3600 }), true);
  }
  function request(url: string) {
    return firstValueFrom(injector.get(HttpClient).get(url, {
      context: new HttpContext().set(PROTECTED_API, true),
      headers: { Authorization: 'Bearer supplied-in-error' },
    }));
  }
  return { requests, navigation, window, injector, get auth() { return injector.get(RestAuth); }, session, respond, fail, login, establish, request };
}

const formElement = { querySelector: () => ({ focus() {} }) } as unknown as HTMLFormElement;

test('REST-01 registro 201 y 409, DTO normalizado y sin Bearer ni sesión', async (t) => {
  const f = setup(t, { registering: true });
  f.establish();
  const existing = f.session.credential();
  const screen = f.injector.runInContext(() => new Auth());
  screen.form.setValue({ ...input, name: '  Fixture  ' });
  const first = screen.submit(formElement);
  assert.equal(f.requests[0].request.url, base + '/auth/registro');
  assert.equal(f.requests[0].request.method, 'POST');
  assert.equal(f.requests[0].request.headers.has('Authorization'), false);
  assert.deepEqual(f.requests[0].request.body, { ...input, email: user.email, name: user.name });
  f.fail(0, 409, 'EMAIL_DUPLICATE');
  await first;
  assert.match(screen.fieldErrors().email, /Ya existe/);
  assert.equal(screen.form.controls.email.value.trim(), 'Fixture@Example.test');
  assert.equal(screen.form.controls.password.value, '');
  screen.form.controls.password.setValue(input.password);
  const second = screen.submit(formElement);
  f.respond(1, 201, user);
  await second;
  assert.deepEqual(f.session.credential(), existing);
  assert.deepEqual(f.navigation, [{ url: '/login', extras: { replaceUrl: true, info: 'registered' } }]);
});

test('REST-02 login 200 y 401 público, duplicación bloqueada en el formulario', async (t) => {
  const f = setup(t);
  const screen = f.injector.runInContext(() => new Auth());
  screen.form.setValue({ ...input, name: '' });
  const first = screen.submit(formElement);
  assert.equal(screen.pending(), true);
  await screen.submit(formElement);
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0].request.url, base + '/auth/login');
  assert.deepEqual(f.requests[0].request.body, { email: user.email, password: input.password });
  f.fail(0, 401, 'INVALID_CREDENTIALS');
  await first;
  assert.match(screen.error(), /incorrectos/);
  assert.equal(f.session.notice(), null);
  screen.form.controls.password.setValue(input.password);
  const second = screen.submit(formElement);
  f.respond(1, 200, loginDto);
  await second;
  assert.deepEqual(f.session.user(), user);
  assert.equal(f.navigation[0].url, '/boards');
});

test('REST-03 solo adjunta Bearer al origen y prefijo autorizados y a solicitudes protegidas', async (t) => {
  const f = setup(t);
  f.establish();
  const urls = [
    base + '/tableros', base + '/auth/login', base + '/auth/registro',
    'http://localhost:3000/api/v10/tableros', 'http://localhost:4200/brand.svg',
    'https://localhost:3000/api/v1/tableros', 'http://localhost:3001/api/v1/tableros',
    'http://localhost.example:3000/api/v1/tableros', base + '/../privado',
  ];
  const calls = urls.map(f.request);
  for (const [index, { request }] of f.requests.entries()) {
    assert.equal(request.headers.get('Authorization'), index === 0 ? 'Bearer ' + token : null, urls[index]);
    if (index === 0) {
      assert.equal(request.redirect, 'error');
      assert.equal(request.credentials, 'omit');
    }
    f.respond(index, 200);
  }
  await Promise.all(calls);
});

test('REST-04 logout 204 limpia inmediatamente y usa solo el Bearer capturado', async (t) => {
  const f = setup(t);
  f.establish();
  const logout = f.auth.logout();
  assert.equal(f.session.user(), null);
  assert.equal(f.session.credential(), null);
  assert.equal(f.session.notice(), 'closing');
  assert.equal(f.requests[0].request.url, base + '/auth/logout');
  assert.equal(f.requests[0].request.headers.get('Authorization'), 'Bearer ' + token);
  assert.equal(f.requests[0].request.body, null);
  assert.equal(f.requests[0].request.responseType, 'text');
  f.respond(0, 204);
  await logout;
  assert.equal(f.session.notice(), 'revoked');
});

test('REST-05 logout sin respuesta conserva cierre local, sin reintento ni feedback obsoleto', async (t) => {
  const f = setup(t);
  f.establish();
  const logout = f.auth.logout();
  f.fail(0, 0, 'NETWORK');
  await logout;
  assert.equal(f.session.notice(), 'revocationUnconfirmed');
  assert.equal(f.session.credential(), null);
  assert.equal(f.requests.length, 1);
  f.establish();
  const oldLogout = f.auth.logout();
  f.establish('test.jwt.new');
  f.respond(1, 204);
  await oldLogout;
  assert.equal(f.session.notice(), null);
  assert.equal(f.session.credential()?.token, 'test.jwt.new');
});

test('REST-06 expiración al recuperar foco y estado vacío en un inyector nuevo', (t) => {
  const f = setup(t);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now);
  f.establish();
  const fresh = setup(t);
  assert.equal(fresh.session.credential(), null);
  assert.equal(fresh.session.user(), null);
  t.mock.method(Date, 'now', () => now + 3_600_000);
  f.window.dispatchEvent(new Event('focus'));
  assert.equal(f.session.user(), null);
  assert.equal(f.session.notice(), 'expired');
});

test('REST-07 un login pendiente cerrado, abortado o desplazado no activa sesión', async (t) => {
  const f = setup(t);
  const closed = f.login();
  await f.auth.logout();
  f.respond(0, 200, loginDto);
  assert.equal(await closed, 'cancelled');
  assert.equal(f.session.user(), null);
  const old = f.login();
  const current = f.login();
  f.respond(2, 200, { ...loginDto, accessToken: 'test.jwt.new' });
  f.respond(1, 200, loginDto);
  assert.equal(await old, 'cancelled');
  assert.equal(await current, 'success');
  const abort = new AbortController();
  const cancelled = f.login(abort.signal);
  abort.abort();
  f.respond(3, 200, loginDto);
  assert.equal(await cancelled, 'cancelled');
  assert.equal(f.session.credential()?.token, 'test.jwt.new');
});

test('REST-08 solo un 401 protegido de la generación vigente invalida sesión; 403 la conserva', async (t) => {
  const f = setup(t);
  f.establish();
  const stale = assert.rejects(f.request(base + '/tableros'));
  f.establish('test.jwt.new');
  f.fail(0, 401, 'UNAUTHENTICATED');
  await stale;
  const forbidden = assert.rejects(f.request(base + '/tableros'));
  f.fail(1, 403, 'FORBIDDEN');
  await forbidden;
  assert.equal(f.session.credential()?.token, 'test.jwt.new');
  const current = assert.rejects(f.request(base + '/tableros'));
  f.fail(2, 401, 'UNAUTHENTICATED');
  await current;
  assert.equal(f.session.user(), null);
});

test('REST-09 guards separan REST de Demo, incluso para acceso directo a un tablero', (t) => {
  const f = setup(t);
  const guard = () => f.injector.runInContext(() => requireSession({} as never, {} as never));
  assert.equal(guard(), '/login');
  f.establish();
  assert.equal(guard(), true);
  assert.equal(f.injector.runInContext(() => requireActiveBoard({} as never, {} as never)), '/boards');
  const demo = setup(t, { mode: 'demo' });
  assert.equal(demo.injector.runInContext(() => requireSession({} as never, {} as never)), true);
  assert.equal(demo.session.user(), null);
});

test('REST-10 red y 429 mantienen el formulario recuperable y respetan Retry-After', async (t) => {
  const f = setup(t);
  const screen = f.injector.runInContext(() => new Auth());
  screen.form.setValue({ ...input, name: '' });
  const network = screen.submit(formElement);
  f.fail(0, 0, 'NETWORK');
  await network;
  assert.match(screen.error(), /No se pudo confirmar/);
  screen.form.controls.password.setValue(input.password);
  const limit = screen.submit(formElement);
  f.fail(1, 429, 'RATE_LIMITED', new HttpHeaders({ 'Retry-After': '5' }));
  await limit;
  assert.match(screen.error(), /5 s/);
  assert.equal(screen.rateLimited(), true);
  await screen.submit(formElement);
  assert.equal(f.requests.length, 2);
  assert.equal(f.session.user(), null);
  assert.deepEqual(classifyApiError(new HttpErrorResponse({ status: 503 })), { kind: 'server' });
});

test('REST-11 una respuesta 200 con proyección inválida no establece sesión', async (t) => {
  const f = setup(t);
  const attempt = assert.rejects(f.login(), /Respuesta de usuario inválida/);
  f.respond(0, 200, { ...loginDto, user: { ...user, photo: 'https://example.test/picture' } });
  await attempt;
  assert.equal(f.session.user(), null);
});

test('REST-12 base relativa resuelta al origen del frontend y configuración inválida rechazada', (t) => {
  const f = setup(t, { apiBase: '/api/v1' });
  const request = f.login();
  assert.equal(f.requests[0].request.url, 'http://localhost:4200/api/v1/auth/login');
  f.respond(0, 200, loginDto);
  const bad = setup(t, { apiBase: 'https://api.example.test/other' });
  assert.throws(() => bad.injector.get(AuthHttp), /Configuración inválida/);
  return request;
});
