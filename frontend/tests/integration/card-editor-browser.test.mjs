import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import { resolve, sep, extname } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';

const port = Number(process.env.KAN33_FIXTURE_PORT);
const build = resolve(process.env.KAN33_BROWSER_BUILD ?? 'frontend/dist/audit-rest/browser');
const existingPlaywright = process.env.KAN33_PLAYWRIGHT_MODULE;
const fixture = 'http://127.0.0.1:' + port;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

let proxy;
let browser;
let page;
let base;
let boardId;
let listId;
let token;
const password = 'Solo-prueba-browser-2026';
const email = 'browser-' + randomUUID() + '@example.test';
const writes = [];
const requests = [];
const errors = [];
let cardSequence = 0;

async function api(path, { method = 'GET', body, bearer = token, headers = {} } = {}) {
  const response = await fetch(fixture + '/api/v1' + path, {
    method, redirect: 'error',
    headers: {
      ...headers,
      ...(bearer ? { Authorization: 'Bearer ' + bearer } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body && JSON.stringify(body),
  });
  assert.ok(response.ok, method + ' ' + path + ' → ' + response.status);
  return response.status === 204 ? null : response.json();
}

async function serve(req, res) {
  const path = new URL(req.url, 'http://127.0.0.1').pathname;
  if (path.startsWith('/api/v1/')) {
    const upstream = request(fixture + req.url, { method: req.method, headers: req.headers }, (reply) => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    });
    upstream.on('error', () => res.writeHead(502).end());
    req.pipe(upstream);
    return;
  }
  let file = resolve(build, '.' + path);
  if (file !== build && !file.startsWith(build + sep)) {
    res.writeHead(404).end();
    return;
  }
  if (!(await stat(file).catch(() => null))?.isFile()) file = resolve(build, 'index.html');
  res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}

const button = (name) => page.getByRole('button', { name, exact: true });
const title = () => page.locator('#rest-card-title');
const description = () => page.locator('#rest-card-description');
const save = () => button('Guardar cambios');
const dialog = () => page.locator('dialog[open]');
const saved = () => page.getByText('Cambios guardados.', { exact: true }).waitFor();
const cardDetail = (card) => api('/tarjetas/' + card.id);

async function openCard(card) {
  await button('Opciones de tarjeta ' + card.title).click();
  await button('Abrir tarjeta').click();
  await title().waitFor();
}

async function dismissCard() {
  const close = button('Cerrar detalle');
  if (!(await close.isVisible())) return;
  const discard = (box) => box.accept();
  page.on('dialog', discard);
  try {
    await close.click();
    await dialog().waitFor({ state: 'hidden' });
  } finally {
    page.off('dialog', discard);
  }
}

async function openNewCard() {
  await dismissCard();
  const card = await api('/listas/' + listId + '/tarjetas', {
    method: 'POST', body: { title: 'Caso navegador ' + (++cardSequence), description: null },
  });
  await page.getByRole('link', { name: 'Mis tableros', exact: true }).click();
  await page.getByRole('link', { name: 'Abrir tablero Auditoría navegador' }).click();
  await openCard(card);
  writes.length = 0;
  return card;
}

before(async () => {
  assert.ok(existingPlaywright, 'Indique KAN33_PLAYWRIGHT_MODULE con la ruta de Playwright existente');
  assert.ok(Number.isInteger(port) && port > 0 && port < 65536, 'Indique el puerto del fixture aislado');
  await stat(resolve(build, 'index.html'));
  const marker = await fetch(fixture + '/__kan33_fixture', { redirect: 'error' });
  assert.equal(marker.ok, true);
  assert.deepEqual(await marker.json(), { fixture: 'kan33-local', database: 'kan33_isolated' });
  const { chromium } = (await import(pathToFileURL(existingPlaywright).href)).default;
  proxy = createServer((req, res) => {
    void serve(req, res).catch(() => res.writeHead(500).end());
  });
  await new Promise((resolveListen) => proxy.listen(0, '127.0.0.1', resolveListen));
  base = 'http://127.0.0.1:' + proxy.address().port;
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(7000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (!url.pathname.startsWith('/api/v1/')) return;
    const call = req.method() + ' ' + url.pathname;
    requests.push(call);
    if (req.method() !== 'GET') writes.push(call);
  });
});

after(async () => {
  await browser?.close();
  if (proxy?.listening) await new Promise((done) => proxy.close(done));
  assert.deepEqual(errors, []);
});

test('navegador: registro y acceso mediante formularios Angular', async () => {
  await page.goto(base + '/register');
  await page.locator('#auth-name').fill('Persona auditora');
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  await button('Crear mi cuenta').click();
  await page.waitForURL('**/login');
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(password);
  const loginResponse = page.waitForResponse((reply) => reply.url().endsWith('/auth/login'));
  await button('Iniciar sesión').click();
  const response = await loginResponse;
  assert.equal(response.status(), 200);
  token = (await response.json()).accessToken;
  await page.waitForURL('**/boards');
});

test('navegador: crea tablero, lista y tarjeta mediante sus diálogos', async () => {
  await button('Nuevo tablero').click();
  await page.locator('#board-name').fill('Auditoría navegador');
  await dialog().locator('button[type=submit]').click();
  await page.getByRole('link', { name: 'Abrir tablero Auditoría navegador' }).click();
  await page.waitForURL('**/boards/*');
  boardId = new URL(page.url()).pathname.split('/').at(-1);
  await button('+ Añadir lista').click();
  await page.locator('#rest-list-name').fill('Lista de validación');
  await page.locator('#rest-list-wip').fill('25');
  await dialog().locator('button[type=submit]').click();
  await page.getByRole('heading', { name: 'Lista de validación' }).waitFor();
  listId = (await api('/tableros/' + boardId + '/kanban')).lists[0].id;
  await button('Añadir tarjeta').click();
  await title().fill('Tarjeta de validación');
  await button('Crear tarjeta').click();
  await button('Opciones de tarjeta Tarjeta de validación').waitFor();
});

test('navegador: título y descripción son locales hasta pulsar Guardar y persisten al reabrir', async (t) => {
  const card = await openNewCard();
  assert.equal(await save().isDisabled(), true);
  await title().fill('Título editado en navegador');
  await description().fill('Descripción editada en navegador');
  await page.getByText('Cambios sin guardar', { exact: true }).waitFor();
  assert.deepEqual(writes, []);
  assert.equal((await cardDetail(card)).card.title, card.title);
  const start = performance.now();
  const before = requests.length;
  await save().click();
  await saved();
  const reads = requests.slice(before).filter((call) => call.startsWith('GET '));
  t.diagnostic('Guardado a confirmación visible: ' + (performance.now() - start).toFixed(1) +
    ' ms, ' + writes.length + ' escrituras, ' + reads.length + ' lecturas');
  assert.deepEqual(writes, ['PATCH /api/v1/tarjetas/' + card.id]);
  await button('Cerrar detalle').click();
  await openCard({ title: 'Título editado en navegador' });
  assert.equal(await title().inputValue(), 'Título editado en navegador');
  assert.equal(await description().inputValue(), 'Descripción editada en navegador');
});

test('navegador: el teclado en el campo de título conserva el borrador hasta activar Guardar', async () => {
  const card = await openNewCard();
  await title().fill('Título pendiente');
  await title().press('Enter');
  assert.deepEqual(writes, []);
  assert.equal((await cardDetail(card)).card.title, card.title);
  assert.equal(await title().inputValue(), 'Título pendiente');
});

test('navegador: X y Escape protegen el borrador y devuelven el foco al cerrar', async () => {
  const card = await openNewCard();
  await title().fill('Conserva este borrador');
  let confirm = page.waitForEvent('dialog').then((box) => box.dismiss());
  await button('Cerrar detalle').click();
  await confirm;
  assert.equal(await title().inputValue(), 'Conserva este borrador');
  confirm = page.waitForEvent('dialog').then((box) => box.accept());
  await page.keyboard.press('Escape');
  await confirm;
  await dialog().waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
    'Opciones de tarjeta ' + card.title);
  assert.deepEqual(writes, []);
});

test('navegador: checklist e ítem temporal y dos comentarios se publican en orden una vez', async (t) => {
  const card = await openNewCard();
  if (await button('Checklist').isVisible()) await button('Checklist').click();
  await page.getByLabel('Nombre del nuevo checklist').fill('Verificaciones');
  await button('Crear checklist').click();
  await page.getByLabel('Nuevo ítem').fill('Revisar la tarjeta');
  await button('Añadir ítem').click();
  await page.getByRole('checkbox', { name: 'Revisar la tarjeta' }).check();
  if (await button('Actividad').isVisible()) await button('Actividad').click();
  await page.getByLabel('Nuevo comentario').fill('Primero, añadido');
  await button('Añadir comentario').click();
  await page.getByLabel('Nuevo comentario').fill('Segundo, escrito');
  assert.deepEqual(writes, []);
  const start = performance.now();
  const before = requests.length;
  await save().click();
  await saved();
  const reads = requests.slice(before).filter((call) => call.startsWith('GET '));
  t.diagnostic('Guardado a confirmación visible: ' + (performance.now() - start).toFixed(1) +
    ' ms, ' + writes.length + ' escrituras, ' + reads.length + ' lecturas');
  const result = await cardDetail(card);
  assert.equal(result.checklist.name, 'Verificaciones');
  const [item] = result.checklist.items;
  assert.match(item.id, /^[a-f0-9-]{36}$/);
  assert.equal(item.completed, true);
  assert.deepEqual(result.comments.map(({ content }) => content), ['Primero, añadido', 'Segundo, escrito']);
  assert.deepEqual(writes, [
    'POST /api/v1/tarjetas/' + card.id + '/checklist',
    'POST /api/v1/checklists/' + result.checklist.id + '/items',
    'PATCH /api/v1/items/' + item.id + '/estado',
    'POST /api/v1/tarjetas/' + card.id + '/comentarios',
    'POST /api/v1/tarjetas/' + card.id + '/comentarios',
  ]);
});

test('navegador: una edición incompleta del checklist impide guardar todo el lote', async () => {
  const card = await openNewCard();
  await title().fill('Edición sin enviar');
  if (await button('Checklist').isVisible()) await button('Checklist').click();
  await page.getByLabel('Nombre del nuevo checklist').fill('Todavía no añadido');
  await save().click();
  await page.getByRole('alert').filter({ hasText: 'Termina o cancela' }).waitFor();
  assert.equal(await page.getByLabel('Nombre del nuevo checklist').inputValue(), 'Todavía no añadido');
  assert.deepEqual(writes, []);
  assert.equal((await cardDetail(card)).card.title, card.title);
});

test('navegador: renombrar checklist y editar un ítem conserva sus identificadores', async () => {
  const card = await openNewCard();
  const checklist = await api('/tarjetas/' + card.id + '/checklist', { method: 'POST', body: { name: 'Original' } });
  const item = await api('/checklists/' + checklist.id + '/items', { method: 'POST', body: { description: 'Ítem base' } });
  await button('Cerrar detalle').click();
  await openCard(card);
  if (await button('Checklist').isVisible()) await button('Checklist').click();
  await button('Renombrar').click();
  await page.getByLabel('Nombre del checklist').fill('Revisión');
  await button('Guardar nombre').click();
  await button('Editar Ítem base').click();
  await page.getByLabel('Descripción del ítem').fill('Ítem actualizado');
  await button('Guardar ítem').click();
  assert.deepEqual(writes, []);
  await save().click();
  await saved();
  const detail = await cardDetail(card);
  assert.equal(detail.checklist.id, checklist.id);
  assert.equal(detail.checklist.name, 'Revisión');
  assert.equal(detail.checklist.items[0].id, item.id);
  assert.equal(detail.checklist.items[0].description, 'Ítem actualizado');
});

test('navegador: eliminación de checklist permanece local hasta confirmar el lote', async () => {
  const card = await openNewCard();
  const checklist = await api('/tarjetas/' + card.id + '/checklist', { method: 'POST', body: { name: 'Eliminar' } });
  await api('/checklists/' + checklist.id + '/items', { method: 'POST', body: { description: 'Ítem asociado' } });
  await button('Cerrar detalle').click();
  await openCard(card);
  if (await button('Checklist').isVisible()) await button('Checklist').click();
  await button('Eliminar').click();
  await button('Confirmar eliminación').click();
  assert.deepEqual(writes, []);
  assert.equal((await cardDetail(card)).checklist.id, checklist.id);
  await save().click();
  await saved();
  assert.equal((await cardDetail(card)).checklist, null);
  assert.deepEqual(writes, ['DELETE /api/v1/checklists/' + checklist.id]);
});

test('navegador: quitar un comentario pendiente cancela su publicación', async () => {
  const card = await openNewCard();
  if (await button('Actividad').isVisible()) await button('Actividad').click();
  await page.getByLabel('Nuevo comentario').fill('Descartado');
  await button('Añadir comentario').click();
  await button('Quitar').click();
  await dialog().locator('button:disabled').filter({ hasText: 'Guardar cambios' }).waitFor();
  assert.equal(await save().isDisabled(), true);
  assert.deepEqual(writes, []);
  assert.deepEqual((await cardDetail(card)).comments, []);
});

test('navegador: una respuesta de comentario perdida activa la revisión sin duplicar la escritura', async () => {
  const card = await openNewCard();
  const path = '**/tarjetas/' + card.id + '/comentarios';
  await page.route(path, async (route) => {
    const result = await route.fetch();
    assert.equal(result.status(), 201);
    await route.abort('failed');
  });
  try {
    await title().fill('Guardado antes del comentario');
    if (await button('Actividad').isVisible()) await button('Actividad').click();
    await page.getByLabel('Nuevo comentario').fill('Persistido sin respuesta');
    await save().click();
    await page.getByText('Guardado parcial. Revisa los cambios.').waitFor();
    assert.equal(await save().isDisabled(), true);
    await page.getByText('Consultar borrador del último intento').click();
    await page.getByText('Comentario: Persistido sin respuesta', { exact: true }).waitFor();
    assert.deepEqual(writes, ['PATCH /api/v1/tarjetas/' + card.id, 'POST /api/v1/tarjetas/' + card.id + '/comentarios']);
    const result = await cardDetail(card);
    assert.equal(result.card.title, 'Guardado antes del comentario');
    assert.deepEqual(result.comments.map(({ content }) => content), ['Persistido sin respuesta']);
  } finally {
    await page.unroute(path);
  }
});

test('navegador: una respuesta demorada bloquea el doble envío y el cierre', async () => {
  const card = await openNewCard();
  const path = '**/tarjetas/' + card.id + '/comentarios';
  const { promise, resolve: release } = Promise.withResolvers();
  await page.route(path, async (route) => {
    await promise;
    await route.continue();
  });
  try {
    if (await button('Actividad').isVisible()) await button('Actividad').click();
    await page.getByLabel('Nuevo comentario').fill('Enviar una sola vez');
    await save().dblclick();
    const pending = button('Guardando…');
    await pending.waitFor();
    assert.equal(await pending.isDisabled(), true);
    assert.equal(await button('Cerrar detalle').isDisabled(), true);
    await page.keyboard.press('Escape');
    assert.equal(await dialog().count(), 1);
    release();
    await saved();
    assert.equal((await cardDetail(card)).comments.length, 1);
    assert.deepEqual(writes, ['POST /api/v1/tarjetas/' + card.id + '/comentarios']);
  } finally {
    release();
    await page.unroute(path);
  }
});

test('navegador: el editor móvil expone pestañas y mantiene la actividad dentro del ancho', async () => {
  const card = await openNewCard();
  await page.setViewportSize({ width: 390, height: 844 });
  try {
    await button('Checklist').click();
    await page.getByLabel('Nombre del nuevo checklist').waitFor();
    assert.equal(await button('Checklist').getAttribute('aria-pressed'), 'true');
    await button('Actividad').click();
    await page.getByLabel('Nuevo comentario').waitFor();
    assert.equal(await button('Actividad').getAttribute('aria-pressed'), 'true');
    assert.equal(await button('Checklist').getAttribute('aria-pressed'), 'false');
    assert.equal(await dialog().evaluate((element) => element.scrollWidth <= element.clientWidth + 1), true);
    await button('Cerrar detalle').click();
    await dialog().waitFor({ state: 'hidden' });
    await page.waitForFunction((label) => document.activeElement?.getAttribute('aria-label') === label,
      'Opciones de tarjeta ' + card.title);
  } finally {
    await page.setViewportSize({ width: 1280, height: 900 });
  }
});

test('navegador: conflicto de selectores conserva el borrador y exige reaplicación explícita', async () => {
  const card = await openNewCard();
  await page.setViewportSize({ width: 390, height: 844 });
  try {
    const priority = page.getByRole('group', { name: 'Selectores de la tarjeta' }).locator('select');
    await priority.selectOption('Alta');
    await api('/tarjetas/' + card.id + '/selectores', {
      method: 'PUT', headers: { 'If-Match': '"' + card.selectorsVersion + '"' },
      body: { assigneeIds: [], labelIds: [], priority: null, dueDate: '2027-02-10' },
    });
    await button('Actividad').click();
    await page.getByLabel('Nuevo comentario').waitFor();
    await save().click();
    await button('Preparar reaplicación').waitFor();
    assert.equal(await button('Detalles').getAttribute('aria-pressed'), 'true');
    assert.equal(await priority.inputValue(), 'Alta');
    assert.equal(await save().isDisabled(), true);
    assert.equal(writes.length, 1);
    await button('Preparar reaplicación').click();
    await page.waitForFunction(() => document.querySelector('app-rest-selector-editor input[type=date]')?.value === '2027-02-10');
    assert.equal(await page.getByLabel('Vencimiento', { exact: true }).inputValue(), '2027-02-10');
    assert.equal(writes.length, 1);
    await save().click();
    await saved();
    const { card: latest } = await cardDetail(card);
    assert.equal(latest.priority, 'Alta');
    assert.equal(latest.dueAt, '2027-02-10T00:00:00.000Z');
    assert.deepEqual(writes, Array(2).fill('PUT /api/v1/tarjetas/' + card.id + '/selectores'));
  } finally {
    await page.setViewportSize({ width: 1280, height: 900 });
  }
});

test('navegador: conserva comillas y texto con marcas sin crear elementos HTML', async () => {
  const card = await openNewCard();
  const content = "O'Connor <b>revisión</b>";
  if (await button('Actividad').isVisible()) await button('Actividad').click();
  await page.getByLabel('Nuevo comentario').fill(content);
  await save().click();
  await saved();
  const comment = dialog().locator('.comment-content').filter({ hasText: content });
  await comment.waitFor();
  assert.equal(await comment.innerText(), content);
  assert.equal(await comment.locator('b').count(), 0);
  assert.equal((await cardDetail(card)).comments[0].content, content);
});

test('navegador: la búsqueda no modifica la ocupación ni la consulta al servidor', async () => {
  await dismissCard();
  const before = requests.length;
  const capacity = page.getByLabel('Capacidad ocupada');
  const occupied = await capacity.getAttribute('aria-valuenow');
  const field = page.getByLabel('Buscar tarjetas');
  await field.fill('Tarjeta de validación');
  await page.waitForFunction(() => document.querySelectorAll('[data-move-card]').length === 1);
  await button('Opciones de tarjeta Tarjeta de validación').waitFor();
  assert.equal(await capacity.getAttribute('aria-valuenow'), occupied);
  await field.fill('sin-coincidencia-316');
  await button('Opciones de tarjeta Tarjeta de validación').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('[data-move-card]').count(), 0);
  assert.equal(await capacity.getAttribute('aria-valuenow'), occupied);
  await button('Limpiar búsqueda').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-move-card]').length > 1);
  assert.equal(requests.length, before);
});

const guestEmail = 'guest-' + randomUUID() + '@example.test';
const guestName = 'Persona invitada';
let guestId;

test('navegador: ADMIN incorpora un observador y comprueba su rol en el padrón', async () => {
  const guest = await api('/auth/registro', {
    method: 'POST', bearer: null, body: { email: guestEmail, password, name: guestName },
  });
  guestId = guest.id;
  await button('Miembros').click();
  await page.getByLabel('Correo del usuario').fill(guestEmail);
  await page.getByLabel('Rol inicial').selectOption('OBSERVADOR');
  await button('Añadir miembro').click();
  const member = page.getByRole('list', { name: 'Membresías del tablero' }).getByRole('listitem')
    .filter({ hasText: guestEmail });
  await member.getByText('Observador', { exact: true }).waitFor();
  assert.ok(guestId);
  await button('Cerrar miembros').click();
  await dialog().waitFor({ state: 'hidden' });
});

async function guestPage() {
  const guest = await browser.newPage();
  guest.setDefaultTimeout(7000);
  guest.on('pageerror', (error) => errors.push(error.message));
  await guest.goto(base + '/login');
  await guest.locator('#auth-email').fill(guestEmail);
  await guest.locator('#auth-password').fill(password);
  await guest.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await guest.getByRole('link', { name: 'Abrir tablero Auditoría navegador' }).click();
  return guest;
}

test('navegador: OBSERVADOR puede abrir la tarjeta sin controles para escribir', async () => {
  const guest = await guestPage();
  try {
    await guest.getByRole('button', { name: 'Tarjeta de validación', exact: true }).click();
    const modal = guest.getByRole('dialog', { name: 'Detalle de tarjeta' });
    await modal.getByLabel('Título', { exact: true }).waitFor();
    assert.equal(await modal.getByLabel('Título', { exact: true }).getAttribute('readonly'), '');
    assert.equal(await modal.getByRole('button', { name: 'Guardar cambios' }).count(), 0);
    assert.equal(await modal.getByLabel('Nuevo comentario').count(), 0);
    assert.equal(await guest.getByRole('button', { name: 'Miembros', exact: true }).count(), 0);
  } finally {
    await guest.close();
  }
});

test('navegador: ADMIN actualiza el rol y MIEMBRO colabora desde otra sesión', async () => {
  await button('Miembros').click();
  await button('Editar rol de ' + guestName).click();
  await page.getByLabel('Nuevo rol').selectOption('MIEMBRO');
  await button('Guardar rol').click();
  await button('Editar rol de ' + guestName).waitFor();
  await button('Cerrar miembros').click();
  await dialog().waitFor({ state: 'hidden' });

  const guest = await guestPage();
  try {
    await guest.getByRole('button', { name: 'Tarjeta de validación', exact: true }).click();
    const modal = guest.getByRole('dialog', { name: 'Detalle de tarjeta' });
    await modal.getByLabel('Nuevo comentario').fill('Colaboración de miembro');
    await modal.getByRole('button', { name: 'Guardar cambios' }).click();
    await modal.getByText('Cambios guardados.', { exact: true }).waitFor();
    const snapshot = await api('/tableros/' + boardId + '/kanban');
    const card = snapshot.cards.find(({ title }) => title === 'Tarjeta de validación');
    const detail = await cardDetail(card);
    assert.deepEqual(detail.comments.map(({ authorId, content }) => ({ authorId, content })),
      [{ authorId: guestId, content: 'Colaboración de miembro' }]);
    assert.equal(await modal.getByRole('button', { name: 'Crear checklist' }).count(), 0);
  } finally {
    await guest.close();
  }
});

test('navegador: un cambio de rol durante el envío deniega la escritura y conserva el servidor', async () => {
  const snapshot = await api('/tableros/' + boardId + '/kanban');
  const card = snapshot.cards.find(({ title }) => title === 'Tarjeta de validación');
  const before = await cardDetail(card);
  const guest = await guestPage();
  try {
    await guest.route('**/tarjetas/' + card.id + '/comentarios', async (route) => {
      await api('/tableros/' + boardId + '/miembros/' + guestId, {
        method: 'PATCH', body: { role: 'OBSERVADOR' },
      });
      await route.continue();
    });
    await guest.getByRole('button', { name: card.title, exact: true }).click();
    const modal = guest.getByRole('dialog', { name: 'Detalle de tarjeta' });
    await modal.getByLabel('Nuevo comentario').fill('De permiso retirado');
    const denied = guest.waitForResponse((reply) => reply.url().endsWith('/comentarios'));
    await modal.getByRole('button', { name: 'Guardar cambios' }).click();
    assert.equal((await denied).status(), 403);
    await modal.getByRole('alert').filter({ hasText: 'Tu rol ya no permite' }).waitFor();
    assert.equal(await modal.getByRole('button', { name: 'Guardar cambios' }).count(), 0);
    assert.deepEqual(await cardDetail(card), before);
  } finally {
    await guest.close();
  }
});

test('navegador: retirar una membresía desde el padrón actualiza el acceso', async () => {
  await button('Miembros').click();
  await button('Retirar a ' + guestName).click();
  await button('Retirar miembro').click();
  await button('Retirar a ' + guestName).waitFor({ state: 'hidden' });
  const members = await api('/tableros/' + boardId + '/miembros');
  assert.equal(members.some(({ userId }) => userId === guestId), false);
  await button('Cerrar miembros').click();
  await dialog().waitFor({ state: 'hidden' });
});

test('navegador: abre historial y métricas bajo demanda desde el tablero', async () => {
  for (const [label, endpoint] of [['Historial', 'historial'], ['Métricas', 'metricas']]) {
    const read = page.waitForResponse((reply) => reply.url().endsWith('/' + endpoint));
    await button(label).click();
    assert.equal((await read).status(), 200);
    await dialog().waitFor();
    await page.keyboard.press('Escape');
    await dialog().waitFor({ state: 'hidden' });
  }
});

test('navegador: mueve una tarjeta a otra lista y reconcilia su posición y capacidad', async () => {
  await dismissCard();
  const destination = await api('/tableros/' + boardId + '/listas', {
    method: 'POST', body: { name: 'Lista de destino', wipLimit: 2 },
  });
  await page.getByRole('link', { name: 'Mis tableros', exact: true }).click();
  await page.getByRole('link', { name: 'Abrir tablero Auditoría navegador' }).click();
  const initial = await api('/tableros/' + boardId + '/kanban');
  const card = initial.cards.find(({ title }) => title === 'Tarjeta de validación');
  await button('Mover Tarjeta de validación').click();
  const modal = page.getByRole('dialog', { name: 'Mover tarjeta' });
  await modal.getByRole('radio', { name: /Lista de destino/ }).check();
  const moved = page.waitForResponse((reply) => reply.url().endsWith('/' + card.id + '/mover'));
  await modal.getByRole('button', { name: 'Mover tarjeta', exact: true }).click();
  assert.equal((await moved).status(), 200);
  await modal.waitFor({ state: 'hidden' });
  const detail = await cardDetail(card);
  assert.equal(detail.card.listId, destination.id);
  assert.equal(detail.card.position, 0);
  const snapshot = await api('/tableros/' + boardId + '/kanban');
  assert.equal(snapshot.wip.find(({ listId }) => listId === destination.id).activeCount, 1);
  assert.equal(snapshot.wip.find((entry) => entry.listId === listId).activeCount,
    initial.wip.find((entry) => entry.listId === listId).activeCount - 1);
});

test('navegador: archiva el tablero y lo restaura desde el inventario archivado', async () => {
  await page.getByRole('link', { name: 'Mis tableros', exact: true }).click();
  const options = button('Opciones de Auditoría navegador');
  await options.click();
  await button('Archivar tablero').click();
  await dialog().locator('button[type=submit]').click();
  await options.waitFor({ state: 'hidden' });
  await page.getByRole('group', { name: 'Estado de los tableros' }).getByRole('button', { name: 'Archivados' }).click();
  await options.click();
  await button('Restaurar tablero').click();
  await dialog().locator('button[type=submit]').click();
  await options.waitFor({ state: 'hidden' });
  await page.getByRole('group', { name: 'Estado de los tableros' }).getByRole('button', { name: 'Activos' }).click();
  await page.getByRole('link', { name: 'Abrir tablero Auditoría navegador' }).waitFor();
});

test('navegador: edita el perfil y conserva la identidad al reabrirlo', async () => {
  await button('Perfil').click();
  const name = page.getByLabel('Nombre completo', { exact: true });
  await name.waitFor();
  assert.equal(await name.inputValue(), 'Persona auditora');
  await name.fill('Persona actualizada');
  await save().click();
  await page.getByText('Perfil actualizado.', { exact: true }).waitFor();
  if (await button('Cerrar perfil').isVisible()) await button('Cerrar perfil').click();
  assert.equal((await api('/usuarios/me')).name, 'Persona actualizada');
  await button('Perfil').click();
  assert.equal(await name.inputValue(), 'Persona actualizada');
  await button('Cerrar perfil').click();
});

test('navegador: salir revoca el Bearer y devuelve al formulario de acceso', async () => {
  const logout = page.waitForResponse((reply) => reply.url().endsWith('/auth/logout'));
  await button('Salir').click();
  assert.equal((await logout).status(), 204);
  await page.waitForURL('**/login');
  await button('Iniciar sesión').waitFor();
  const response = await fetch(fixture + '/api/v1/usuarios/me', {
    headers: { Authorization: 'Bearer ' + token },
  });
  assert.equal(response.status, 401);
});
