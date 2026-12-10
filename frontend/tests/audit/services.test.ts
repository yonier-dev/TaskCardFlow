import '@angular/compiler';
import { BoardMetricsMock } from '../../src/app/mocks/board-metrics.mock';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createEnvironmentInjector } from '@angular/core';
import { AuthMock } from '../../src/app/mocks/auth.mock';
import { BoardsMock } from '../../src/app/mocks/boards.mock';
import { ListsMock } from '../../src/app/mocks/lists.mock';
import { CardsMock } from '../../src/app/mocks/cards.mock';
import { LabelsMock } from '../../src/app/mocks/labels.mock';
import { CardActivityMock } from '../../src/app/mocks/card-activity.mock';
import { HistoryMock } from '../../src/app/mocks/history.mock';
import { emptyCriteria, filterCards } from '../../src/app/features/kanban/card-search';
import { formatCardDueDate } from '../../src/app/models/card';

const injector = createEnvironmentInjector(
  [AuthMock, BoardsMock, ListsMock, CardsMock, LabelsMock, HistoryMock, CardActivityMock, BoardMetricsMock], null,
);
const auth = injector.get(AuthMock);
const boards = injector.get(BoardsMock);
const lists = injector.get(ListsMock);
const cards = injector.get(CardsMock);
const labels = injector.get(LabelsMock);
const activity = injector.get(CardActivityMock);
const email = (name: string) => name.toLowerCase() + '@example.test';
const password = 'audit-fixture';
const login = (name: string, secret = password) =>
  auth.login({ email: email(name), password: secret }, new AbortController().signal);
const details = { title: 'Auditar <acceso>', description: 'Flujo   principal' };

test('A01 KAN-21 manifest y lock coinciden en dependencias directas', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  for (const group of ['dependencies', 'devDependencies']) {
    assert.deepEqual(pkg[group], lock.packages[''][group]);
    for (const name of Object.keys(pkg[group])) assert.ok(lock.packages['node_modules/' + name]?.version);
  }
});

test('A02 KAN-22 inventario de 44 frames y recursos locales', () => {
  const inventory = JSON.parse(readFileSync('../docs/frontend/design/figma-frames.json', 'utf8')).frames;
  const frames = inventory.filter(({ variant }) => variant === 'escritorio' || variant === 'celular');
  assert.equal(new Set(inventory.map(({ nodeId }) => nodeId)).size, inventory.length);
  assert.equal(frames.length, 44);
  assert.equal(new Set(frames.map(({ nodeId }) => nodeId)).size, 44);
  for (let i = 0; i < frames.length; i += 2) {
    assert.equal(frames[i].name.slice(0, 2), frames[i + 1].name.slice(0, 2));
    assert.deepEqual([frames[i].width, frames[i].height, frames[i + 1].width, frames[i + 1].height], [1180, 740, 390, 844]);
  }
  assert.ok(readFileSync('public/fonts/InterVariable.woff2').length > 0);
  assert.match(readFileSync('public/brand/taskcardflow.svg', 'utf8'), /<svg/);
});

test('A03 KAN-23 el servicio rechaza entradas inválidas sin crear cuenta', async () => {
  const inputs = [
    { email: 'inválido', name: 'Correcto', password },
    { email: email('spaces'), name: '   ', password },
    { email: email('empty'), name: 'Correcto', password: '' },
    { email: email('long'), name: 'x'.repeat(121), password },
  ];
  const results = await Promise.all(inputs.map((input) => auth.register(input)));
  assert.deepEqual(results, Array(4).fill('invalid'));
  for (const input of inputs) assert.equal(auth.registeredUserByEmail(input.email), undefined);
});

test('A04–A13 KAN-23 a KAN-32 escenarios A–D con servicios integrados', async (suite) => {
  const check = async (name, fn) => {
    await suite.test(name, async () => fn());
  };
  let board, other, source, destination, free, fourth, card, label, secondLabel, member, assignment, ctx;
  const history = () => boards.historyFor(board.id);
  const record = (action, fn) => {
    const count = history().length;
    fn();
    assert.equal(history().length, count + 1);
    assert.equal(history()[0].action, action);
  };
  await check('A04 KAN-23 duplicados simultáneos, inicio y cierre', async () => {
    await Promise.all(['Admin', 'Member', 'Observer'].map(async (name) => {
      assert.equal(await auth.register({ name, email: email(name), password }), 'success');
    }));
    const repeated = { name: 'Race', email: email('Race'), password };
    assert.deepEqual((await Promise.all([auth.register(repeated), auth.register(repeated)])).sort(), ['duplicate', 'success']);
    assert.equal(await login('Nobody'), 'invalid');
    assert.equal(await login('Admin', 'incorrect'), 'invalid');
    assert.equal(await login('Admin'), 'success');
    auth.signOut();
    assert.equal(auth.user(), null);
    assert.equal(await login('Admin'), 'success');
  });
  await check('A05 KAN-24 tableros, invalidación, aislamiento y restauración', () => {
    assert.equal(boards.create('   '), null);
    assert.equal(boards.create('x'.repeat(400)), null);
    board = boards.create('Auditoría');
    other = boards.create('Aislado');
    assert.equal(boards.activeBoard('missing'), undefined);
    record('TABLERO_EDITADO', () => assert.equal(boards.rename(board.id, 'Auditoría V1'), true));
    assert.equal(boards.setArchived(board.id, true), true);
    assert.equal(boards.activeBoard(board.id), undefined);
    assert.equal(boards.setArchived(board.id, false), true);
  });
  await check('A06 KAN-25 membresías, cambios y protección del creador', () => {
    assert.equal(boards.addMember(board.id, email('Nobody'), 'MIEMBRO'), 'unknownUser');
    record('MIEMBRO_AGREGADO', () => assert.equal(boards.addMember(board.id, email('Member'), 'MIEMBRO'), 'success'));
    record('MIEMBRO_AGREGADO', () => assert.equal(boards.addMember(board.id, email('Observer'), 'OBSERVADOR'), 'success'));
    member = auth.registeredUserByEmail(email('Member'));
    assert.equal(boards.addMember(board.id, email('Member'), 'MIEMBRO'), 'duplicate');
    assert.equal(boards.removeMember(board.id, auth.user().id), 'creator');
    record('ROL_CAMBIADO', () => assert.equal(boards.changeMemberRole(board.id, member.id, 'ADMIN'), 'success'));
    record('ROL_CAMBIADO', () => assert.equal(boards.changeMemberRole(board.id, member.id, 'MIEMBRO'), 'success'));
  });
  await check('A07 KAN-26 perfil, credenciales actualizadas e identidad', async () => {
    const before = auth.user();
    assert.equal(auth.updateProfile({ name: 'Otro', email: email('Member'), photo: null }), 'duplicate');
    assert.equal(auth.updateProfile({ name: '   ', email: before.email, photo: null }), 'invalid');
    assert.equal(auth.updateProfile({ name: 'Otro', email: 'inválido', photo: null }), 'invalid');
    assert.equal(auth.updateProfile({ name: 'Admin II', email: email('Updated'), photo: null }), 'success');
    assert.equal(auth.user().id, before.id);
    assert.equal(boards.activeBoard(board.id)?.role, 'ADMIN');
    assert.equal(await auth.changePassword('incorrect', 'updated-fixture', new AbortController().signal), 'invalid');
    assert.equal(await auth.changePassword(password, 'updated-fixture', new AbortController().signal), 'success');
    auth.signOut();
    assert.equal(await login('Updated'), 'invalid');
    assert.equal(await login('Updated', 'updated-fixture'), 'success');
  });
  await check('A08 KAN-27 tres listas nuevas, WIP inválido y otro tablero', () => {
    lists.initialize(board.id);
    cards.initialize(board.id);
    for (const value of [0, -1, 1.5, 2147483648]) assert.equal(lists.create(board.id, { name: 'No', wipLimit: value }), null);
    [source, destination, free] = [
      lists.create(board.id, { name: 'Trabajo', wipLimit: 3 }),
      lists.create(board.id, { name: 'Capacidad uno', wipLimit: 1 }),
      lists.create(board.id, { name: 'Libre', wipLimit: null }),
    ];
    fourth = lists.create(other.id, { name: 'Ajena', wipLimit: null });
    assert.equal(cards.cardsFor(board.id).has(destination.id), false);
    assert.equal(lists.edit(board.id, fourth.id, { name: 'Incorrecto', wipLimit: null }), false);
  });
  await check('A09 KAN-28 tarjetas, validaciones, posición y edición', () => {
    assert.equal(cards.create(board.id, source.id, { ...details, title: '  ' }), false);
    assert.equal(cards.create(board.id, source.id, { ...details, title: 'x'.repeat(201) }), false);
    record('TARJETA_CREADA', () => assert.equal(cards.create(board.id, source.id, details), true));
    record('TARJETA_CREADA', () => assert.equal(cards.create(board.id, source.id, { ...details, title: 'Alterna' }), true));
    const before = cards.cardsFor(board.id).get(source.id)[0];
    record('TARJETA_EDITADA', () => assert.equal(cards.edit(board.id, source.id, before.id, { ...details, description: 'Flujo principal' }), true));
    card = cards.activeCard(board.id, source.id, before.id);
    assert.equal(card.position, before.position);
    assert.equal(card.description, 'Flujo principal');
  });
  await check('A10 KAN-30 y KAN-31 detalles, etiquetas, checklist y comentarios', () => {
    assignment = boards.peopleForCards(board.id).find(({ userId }) => userId === member.id);
    label = labels.create(board.id, { name: 'Interfaz', color: '#112233' });
    secondLabel = labels.create(board.id, { name: 'QA', color: '#223344' });
    const foreign = labels.create(other.id, { name: 'Ajena', color: '#FFFFFF' });
    const selectors = { assigneeIds: [assignment.id], labelIds: [label.id, secondLabel.id], priority: 'Alta', dueDate: '2030-02-01' };
    assert.equal(cards.updateSelectors(board.id, source.id, card.id, { ...selectors, assigneeIds: [assignment.id, assignment.id] }), 'duplicate');
    assert.equal(cards.updateSelectors(board.id, source.id, card.id, { ...selectors, assigneeIds: ['foreign'] }), 'unknownMember');
    assert.equal(cards.updateSelectors(board.id, source.id, card.id, { ...selectors, labelIds: [label.id, label.id] }), 'duplicateLabel');
    assert.equal(cards.updateSelectors(board.id, source.id, card.id, { ...selectors, labelIds: [foreign.id] }), 'unknownLabel');
    assert.equal(cards.updateSelectors(board.id, source.id, card.id, { ...selectors, dueDate: '2030-02-30' }), 'invalidDate');
    record('SELECTORES_ACTUALIZADOS', () => assert.equal(cards.updateSelectors(board.id, source.id, card.id, selectors), 'success'));
    card = cards.activeCard(board.id, source.id, card.id);
    assert.equal(card.dueAt, '2030-02-01T00:00:00.000Z');
    assert.match(formatCardDueDate(card.dueAt), /^1\b/);
    ctx = { boardId: board.id, listId: source.id, cardId: card.id };
    assert.equal(activity.checklist(ctx), undefined);
    assert.equal(activity.createChecklist(ctx, 'Pruebas'), true);
    assert.equal(activity.createChecklist(ctx, 'Duplicado'), false);
    assert.equal(activity.renameChecklist(ctx, 'Verificación'), true);
    assert.equal(activity.addItem(ctx, '  '), false);
    assert.equal(activity.addItem(ctx, 'Uno'), true);
    const item = activity.checklist(ctx).items[0];
    assert.equal(activity.editItem(ctx, item.id, 'Dos'), true);
    assert.equal(activity.setCompleted(ctx, item.id, true), true);
    assert.equal(activity.checklist(ctx).items.filter(({ completed }) => completed).length, 1);
    assert.equal(activity.setCompleted(ctx, item.id, false), true);
    assert.equal(activity.setCompleted(ctx, item.id, true), true);
    assert.equal(activity.publish(ctx, '   '), false);
    record('COMENTARIO_PUBLICADO', () => assert.equal(activity.publish(ctx, 'Contenido ficticio'), true));
    assert.equal(activity.commentsFor(ctx)[0].authorId, auth.user().id);
    assert.doesNotMatch(history()[0].detail, /Contenido ficticio/);
  });
  await check('A11 KAN-29 y KAN-32 WIP, orden, filtros y movimientos coherentes', () => {
    const data = cards.cardsFor(board.id).get(source.id);
    const criteria = { ...emptyCriteria(), query: '  FLUJO   PRINCIPAL ', assignees: [assignment.id], labels: ['other', label.id], priorities: ['Alta'], due: ['upcoming'] };
    for (const query of [criteria.query, 'AUDITAR  <acceso>']) {
      assert.deepEqual(filterCards(data, { ...criteria, query }, '2030-01-01').map(({ id }) => id), [card.id]);
    }
    assert.equal(filterCards(data, { ...criteria, due: ['today'] }, '2030-01-01').length, 0);
    assert.deepEqual(cards.cardsFor(board.id).get(source.id), data);
    assert.equal(lists.edit(board.id, source.id, { name: 'Trabajo', wipLimit: 1 }), true);
    assert.equal(cards.isFull(board.id, source.id), true);
    assert.equal(cards.create(board.id, source.id, details), false);
    record('TARJETA_REORDENADA', () => assert.equal(cards.move(board.id, source.id, card.id, source.id, null), 'success'));
    const count = history().length;
    assert.equal(cards.move(board.id, source.id, card.id, source.id, null), 'success');
    assert.equal(cards.move(board.id, source.id, card.id, fourth.id, null), 'unavailable');
    assert.equal(history().length, count);
    record('TARJETA_MOVIDA', () => assert.equal(cards.move(board.id, source.id, card.id, destination.id, null), 'success'));
    assert.equal(cards.isFull(board.id, destination.id), true);
    const otherCard = cards.cardsFor(board.id).get(source.id)[0];
    const rejected = history().length;
    assert.equal(cards.move(board.id, source.id, otherCard.id, destination.id, null), 'full');
    assert.equal(history().length, rejected);
    assert.equal(cards.activeCard(board.id, source.id, otherCard.id), otherCard);
    record('LISTA_ARCHIVADA', () => assert.equal(lists.setArchived(board.id, destination.id, true), true));
    assert.equal(cards.move(board.id, source.id, otherCard.id, destination.id, null), 'unavailable');
    record('LISTA_RESTAURADA', () => assert.equal(lists.setArchived(board.id, destination.id, false), true));
    record('TARJETA_MOVIDA', () => assert.equal(cards.move(board.id, destination.id, card.id, free.id, null), 'success'));
    ctx = { ...ctx, listId: free.id };
    const moved = cards.activeCard(board.id, free.id, card.id);
    assert.deepEqual({ ...moved, listId: card.listId, position: card.position, updatedAt: card.updatedAt }, card);
    assert.equal(activity.checklist(ctx).items[0].completed, true);
    assert.equal(activity.commentsFor(ctx).length, 1);
    const ids = [...cards.cardsFor(board.id).values()].flat().map(({ id }) => id);
    assert.equal(new Set(ids).size, ids.length);
  });
  await check('A12 KAN-25/28/31/32 permisos en servicios con tres cuentas', async () => {
    for (const role of ['Member', 'Observer']) {
      assert.equal(await login(role), 'success');
      assert.ok(boards.activeBoard(board.id));
      assert.equal(boards.activeBoard(other.id), undefined);
      assert.equal(cards.cardsFor(other.id).size, 0);
      assert.equal(boards.historyFor(board.id).length, 0);
      assert.equal(lists.setArchived(board.id, source.id, true), false);
      assert.equal(cards.remove(board.id, free.id, card.id), false);
      assert.equal(cards.move(board.id, free.id, card.id, source.id, null), 'forbidden');
      assert.equal(activity.publish(ctx, 'Colaboración de prueba'), role === 'Member');
      assert.equal(activity.renameChecklist(ctx, 'Rechazado'), false);
    }
    assert.equal(await login('Updated', 'updated-fixture'), 'success');
    assert.equal(history()[0].actorId, member.id);
    record('MIEMBRO_RETIRADO', () => assert.equal(boards.removeMember(board.id, member.id), 'success'));
    assert.deepEqual(cards.activeCard(board.id, free.id, card.id).assigneeIds, []);
    assert.equal(await login('Member'), 'success');
    assert.equal(boards.activeBoard(board.id), undefined);
    assert.equal(await login('Updated', 'updated-fixture'), 'success');
  });
  await check('A13 KAN-31/32 eliminación, historial e integridad de relaciones', () => {
    record('ETIQUETA_ELIMINADA', () => assert.equal(labels.remove(board.id, label.id), true));
    assert.deepEqual(cards.activeCard(board.id, free.id, card.id).labelIds, [secondLabel.id]);
    const entries = history();
    record('TARJETA_RETIRADA', () => assert.equal(cards.remove(board.id, free.id, card.id), true));
    assert.equal(cards.activeCard(board.id, free.id, card.id), undefined);
    assert.deepEqual(history().slice(1), entries);
    assert.ok(history().some(({ cardId, action }) => cardId === card.id && action === 'TARJETA_CREADA'));
    assert.ok(history().some(({ actorName }) => actorName === 'Admin'));
    assert.equal(new Set(history().map(({ id }) => id)).size, history().length);
    assert.ok(history().every((entry, index, all) => !index || entry.createdAt <= all[index - 1].createdAt));
    assert.deepEqual(boards.historyFor(other.id).map(({ action }) => action), ['ETIQUETA_CREADA', 'LISTA_CREADA', 'TABLERO_CREADO']);
  });
});

test('A14 KAN-32 rendimiento del filtro con 100, 500 y 1000 tarjetas', (context) => {
  for (const size of [100, 500, 1000]) {
    const input = Array.from({ length: size }, (_, index) => ({
      ...details, id: String(index), listId: 'synthetic', position: index,
      createdAt: '', updatedAt: '', archived: false, dueAt: null,
      priority: index % 2 === 0 ? 'Alta' as const : 'Baja' as const,
      assigneeIds: [String(index % 5)], labelIds: ['fixture'],
    }));
    const criteria = { ...emptyCriteria(), query: '  FLUJO principal ', assignees: ['0'], priorities: ['Alta'], labels: ['fixture'] };
    const run = () => filterCards(input, criteria, '2030-01-01').length;
    assert.equal(run(), size / 10);
    for (let n = 0; n < 150; n++) run();
    const samples = Array.from({ length: 7 }, () => {
      const start = performance.now();
      let matches = 0;
      for (let n = 0; n < 250; n++) matches += run();
      assert.equal(matches, 250 * size / 10);
      return (performance.now() - start) / 250;
    }).sort((a,b) => a-b);
    context.diagnostic(size + ' tarjetas, ms por consulta (mediana; rango): ' + samples[3].toFixed(4)
      + '; ' + samples[0].toFixed(4) + '–' + samples.at(-1)?.toFixed(4));
  }
});

test('A15 KAN-22 contraste del borde de campos frente a sus fondos', () => {
  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  const styles = readFileSync('src/styles.css', 'utf8');
  const hex = (name: string) => {
    const match = tokens.match(new RegExp('--' + name + ': #([a-f0-9]{6});', 'i'));
    assert.ok(match, name);
    return match[1];
  };
  const luminance = (name: string) => {
    const rgb = hex(name).match(/../g) ?? [];
    return rgb.map((part) => Number.parseInt(part, 16) / 255)
      .map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
      .reduce((total, value, index) => total + value * [0.2126, 0.7152, 0.0722][index], 0);
  };
  assert.match(styles, /[.]ui-input [{][^}]*var[(]--color-control-border[)]/);
  for (const background of ['color-panel', 'color-background', 'color-card']) {
    assert.ok((luminance('color-control-border') + 0.05) / (luminance(background) + 0.05) >= 3, background);
  }
});

test('M01 métricas reactivas, ocupación real, archivo y acceso', async () => {
  const metrics = injector.get(BoardMetricsMock);
  const board = boards.create('Métricas auditadas');
  assert.ok(board);
  const read = () => metrics.forBoard(board.id);
  assert.deepEqual(read(), { total: 0, rows: [] });
  lists.initialize(board.id);
  const custom = lists.create(board.id, { name: 'Control de calidad', wipLimit: null });
  assert.ok(custom);
  cards.initialize(board.id);
  const [first, second] = lists.listsFor(board.id);
  const card = cards.cardsFor(board.id).get(first.id)![0];
  assert.deepEqual(read()?.rows.map(({ count, relative }) => [count, relative]), [[2,100],[1,50],[1,50],[0,0]]);
  assert.equal(cards.create(board.id, custom.id, details), true);
  assert.equal(cards.edit(board.id, first.id, card.id, { ...details, title: 'Actualizada' }), true);
  assert.equal(cards.move(board.id, first.id, card.id, first.id, null), 'success');
  assert.equal(cards.move(board.id, first.id, card.id, custom.id, null), 'success');
  assert.equal(lists.edit(board.id, custom.id, { name: 'Revisión externa', wipLimit: 1 }), true);
  assert.equal(cards.isFull(board.id, custom.id), true);
  const before = cards.cardsFor(board.id);
  assert.equal(filterCards(before.get(custom.id)!, { ...emptyCriteria(), query: 'no aparece' }, '2030-01-01').length, 0);
  assert.equal(read()?.total, 5);
  assert.equal(read()?.rows.at(-1)?.name, 'Revisión externa');
  assert.deepEqual(cards.cardsFor(board.id), before);
  assert.equal(lists.setArchived(board.id, custom.id, true), true);
  assert.equal(read()?.total, 3);
  assert.equal(lists.setArchived(board.id, custom.id, false), true);
  assert.equal(cards.remove(board.id, custom.id, card.id), true);
  assert.equal(read()?.total, 4);
  assert.equal(metrics.forBoard('inexistente'), undefined);
  assert.equal(boards.addMember(board.id, email('Member'), 'MIEMBRO'), 'success');
  assert.equal(boards.addMember(board.id, email('Observer'), 'OBSERVADOR'), 'success');
  for (const role of ['Member','Observer','Race']) {
    assert.equal(await login(role), 'success');
    assert.equal(read(), undefined);
  }
  assert.equal(await login('Updated','updated-fixture'), 'success');
  const member = auth.registeredUserByEmail(email('Member'))!;
  assert.equal(boards.changeMemberRole(board.id, member.id, 'ADMIN'), 'success');
  assert.equal(await login('Member'), 'success');
  assert.equal(read()?.total, 4);
  assert.equal(await login('Updated','updated-fixture'), 'success');
  assert.equal(boards.removeMember(board.id, member.id), 'success');
  assert.equal(await login('Member'), 'success');
  assert.equal(read(), undefined);
  assert.equal(await login('Updated','updated-fixture'), 'success');
  assert.equal(boards.setArchived(board.id, true), true);
  assert.equal(read(), undefined);
  auth.signOut();
  assert.equal(read(), undefined);
});

test.after(() => injector.destroy());

test('V2-01 cerrar sesión invalida un inicio pendiente', async () => {
  const auth = new AuthMock();
  const credentials = { email: 'race-v2@example.test', password: 'fixture' };
  assert.equal(await auth.register({ ...credentials, name: 'Prueba aislada' }), 'success');
  const pending = auth.login(credentials, new AbortController().signal);
  auth.signOut();
  assert.equal(await pending, 'invalid');
  assert.equal(auth.user(), null);
});

test('V2-02 solo el intento de ingreso más reciente puede activar sesión', async () => {
  const auth = new AuthMock();
  const credentials = { email: 'latest-v2@example.test', password: 'fixture' };
  assert.equal(await auth.register({ ...credentials, name: 'Prueba aislada' }), 'success');
  const pending = auth.login(credentials, new AbortController().signal);
  const current = auth.login({ ...credentials, email: 'unknown-v2@example.test' }, new AbortController().signal);
  assert.equal(await current, 'invalid');
  assert.equal(await pending, 'invalid');
  assert.equal(auth.user(), null);
});
