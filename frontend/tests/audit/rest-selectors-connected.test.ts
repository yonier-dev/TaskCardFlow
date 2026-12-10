import '@angular/compiler';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test, { type TestContext } from 'node:test';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { createEnvironmentInjector, ɵChangeDetectionScheduler, ɵEffectScheduler } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { AuthHttp, RestAuth } from '../../src/app/core/auth/auth-http';
import { Session } from '../../src/app/core/auth/session';
import { API_BASE_URL } from '../../src/app/core/http/api-url';
import { authInterceptor } from '../../src/app/core/http/auth.interceptor';
import { BoardsHttp } from '../../src/app/features/boards/rest/boards-http';
import { BoardsState } from '../../src/app/features/boards/rest/boards-state';
import { CardsHttp, CollaborationHttp, LabelsHttp, ListsHttp } from '../../src/app/features/kanban/rest/kanban-http';
import { KanbanState } from '../../src/app/features/kanban/rest/kanban-state';
import { SelectorEditor } from '../../src/app/features/kanban/rest/selector-editor';
import { selectorsFromCard } from '../../src/app/features/kanban/rest/selectors.dto';

const origin = 'http://127.0.0.1:' + (process.env['KAN33_FIXTURE_PORT'] ?? '3000');
const base = origin + '/api/v1';

function client(t: TestContext) {
  const pending = new Set<{ run(): void }>();
  const schedule = (task: { run(): void }) => {
    pending.add(task);
    queueMicrotask(() => { if (pending.delete(task)) task.run(); });
  };
  const writes: string[] = [];
  const injector = createEnvironmentInjector([
    AuthHttp, RestAuth, Session, BoardsHttp, BoardsState, CardsHttp, LabelsHttp, ListsHttp, CollaborationHttp, KanbanState,
    { provide: DOCUMENT, useValue: { baseURI: 'http://localhost:4200/', defaultView: new EventTarget() } },
    { provide: API_BASE_URL, useValue: base },
    { provide: ɵEffectScheduler, useValue: { add: schedule, schedule, remove: (task: { run(): void }) => pending.delete(task) } },
    { provide: ɵChangeDetectionScheduler, useValue: { notify() {} } },
    { provide: HttpClient, useFactory: () => new HttpClient({
      handle: (request) => injector.runInContext(() => authInterceptor(request, (authorized) =>
        new Observable((subscriber) => {
          const controller = new AbortController();
          const headers = new Headers();
          for (const key of authorized.headers.keys()) headers.set(key, authorized.headers.get(key)!);
          const contentType = authorized.detectContentTypeHeader();
          if (contentType && !headers.has('content-type')) headers.set('content-type', contentType);
          if (authorized.method !== 'GET') writes.push(authorized.method + ' ' + authorized.url);
          void fetch(authorized.url, {
            method: authorized.method, headers, body: authorized.serializeBody() as string | null,
            signal: controller.signal, redirect: 'error',
          }).then(async (response) => {
            const text = await response.text();
            const body = text && (authorized.responseType === 'json' || !response.ok) ? JSON.parse(text) : text || null;
            if (!response.ok) throw new HttpErrorResponse({ status: response.status, error: body });
            subscriber.next(new HttpResponse({ status: response.status, body }));
            subscriber.complete();
          }).catch((error) => subscriber.error(error));
          return () => controller.abort();
        }),
      )),
    }) },
  ], null);
  t.after(() => injector.destroy());
  return {
    writes, auth: injector.get(RestAuth), session: injector.get(Session), boards: injector.get(BoardsHttp),
    boardState: injector.get(BoardsState), lists: injector.get(ListsHttp), cards: injector.get(CardsHttp),
    labels: injector.get(LabelsHttp), state: injector.get(KanbanState),
    editor: () => injector.runInContext(() => new SelectorEditor()),
  };
}

test('ST06 conectado: cuatro rutas, tres roles, dos ADMIN concurrentes y cascada en dos tarjetas', {
  skip: process.env['KAN33_ST06_CONNECTED'] !== '1',
}, async (t) => {
  const marker = await fetch(origin + '/__kan33_fixture', { redirect: 'error' });
  assert.equal(marker.ok, true);
  assert.deepEqual(await marker.json(), { fixture: 'kan33-local', database: 'kan33_isolated' });

  const [owner, admin, member, observer] = Array.from({ length: 4 }, () => client(t));
  const identities = [owner, admin, member, observer].map((actor, index) => ({
    actor, email: 'st06-' + index + '-' + randomUUID() + '@example.test',
    password: 'Fixture-ST06-no-real', name: 'Persona ' + index,
  }));
  for (const { actor, email, password, name } of identities) {
    const signal = new AbortController().signal;
    assert.equal(await actor.auth.register({ email, password, name }, signal), 'success');
    assert.equal(await actor.auth.login({ email, password }, signal), 'success');
  }

  const board = await firstValueFrom(owner.boards.create('ST06'));
  await firstValueFrom(owner.boards.addMember(board.id, identities[1].email, 'ADMIN'));
  const m = await firstValueFrom(owner.boards.addMember(board.id, identities[2].email, 'MIEMBRO'));
  const o = await firstValueFrom(owner.boards.addMember(board.id, identities[3].email, 'OBSERVADOR'));
  const list = await firstValueFrom(owner.lists.create(board.id, { name: 'Pendientes', wipLimit: null }));
  const card = await firstValueFrom(owner.cards.create(list.id, { title: 'Primera', description: null }));
  const other = await firstValueFrom(owner.cards.create(list.id, { title: 'Segunda', description: null }));
  for (const { actor } of identities) {
    t.after(actor.boardState.openBoard(board.id));
    t.after(actor.state.open(board.id, actor.session.currentGeneration()!));
    await actor.boardState.loadContext();
    await actor.state.openDetail(card.id);
  }
  assert.deepEqual([owner, admin, member, observer].map((actor) => actor.state.context()!.board.role),
    ['ADMIN', 'ADMIN', 'MIEMBRO', 'OBSERVADOR']);
  assert.notEqual(m.id, m.userId);
  assert.ok(owner.state.context()?.people.some((person) => person.id === m.id));

  assert.equal((await owner.state.saveLabel({ name: 'Primera etiqueta', color: '#aabbcc' })).saved, true);
  assert.equal((await owner.state.saveLabel({ name: 'Segunda etiqueta', color: '#123456' })).saved, true);
  const first = owner.state.context()!.labels.find((label) => label.name === 'Primera etiqueta')!;
  const second = owner.state.context()!.labels.find((label) => label.name === 'Segunda etiqueta')!;
  assert.equal(first.color, '#AABBCC');
  assert.equal((await owner.state.saveLabel({ name: 'Renombrada', color: '#ABCDEF' }, first)).saved, true);

  for (const actor of [member, observer]) {
    await actor.boardState.loadContext();
    assert.equal(actor.state.context()!.labels.length, 2);
    assert.equal((await actor.state.removeLabel(first.id)).saved, false);
    assert.equal((await actor.state.replaceSelectors(card.id, card.selectorsVersion, selectorsFromCard(card))).saved, false);
    for (const forbidden of [
      actor.cards.replaceSelectors(card.id, card.selectorsVersion, selectorsFromCard(card)),
      actor.labels.create(board.id, { name: 'No autorizada', color: '#AABBCC' }),
      actor.labels.edit(first.id, { name: 'No autorizada' }),
      actor.labels.remove(first.id),
    ]) {
      await assert.rejects(firstValueFrom(forbidden), { status: 403 });
      assert.ok(actor.session.user());
    }
  }

  await admin.boardState.loadContext();
  await admin.state.openDetail(card.id);
  const left = owner.editor();
  const right = admin.editor();
  left.start();
  right.start();
  assert.equal(left.draft()?.revision, right.draft()?.revision);
  left.patch({ assigneeIds: [m.id, o.id], labelIds: [first.id, second.id], dueDate: '2026-12-31', priority: 'Alta' });
  right.patch({ priority: 'Media' });
  const draft = right.draft();
  await left.save();
  assert.equal(left.draft(), null);
  await right.save();
  assert.equal(right.review(), true);
  assert.equal(right.draft(), draft);
  const attempts = admin.writes.length;
  right.prepareReapply();
  assert.equal(admin.writes.length, attempts);
  await right.save();
  const saved = admin.state.detail().data!.card;
  assert.deepEqual([...saved.assigneeIds].sort(), [m.id, o.id].sort());
  assert.deepEqual([...saved.labelIds].sort(), [first.id, second.id].sort());
  assert.equal(saved.dueAt, '2026-12-31T00:00:00.000Z');
  assert.equal(saved.priority, 'Media');

  await owner.boardState.loadContext();
  await owner.state.openDetail(other.id);
  assert.equal((await owner.state.replaceSelectors(other.id, other.selectorsVersion, {
    ...selectorsFromCard(other), labelIds: [first.id],
  })).saved, true);
  assert.equal((await owner.state.removeLabel(first.id)).saved, true);
  assert.deepEqual(owner.state.detail().data?.card.labelIds, []);
  const after = owner.state.context()!.lists[0].cards;
  assert.equal(after.length, 2);
  assert.ok(after.every((entry) => !entry.labelIds.includes(first.id)));
  assert.deepEqual(after.find((entry) => entry.id === card.id)?.labelIds, [second.id]);

  await owner.state.openDetail(card.id);
  const final = owner.state.detail().data!.card;
  assert.equal((await owner.state.replaceSelectors(card.id, final.selectorsVersion, {
    assigneeIds: [], labelIds: [], dueDate: null, priority: null,
  })).saved, true);
  assert.deepEqual(selectorsFromCard(owner.state.detail().data!.card),
    { assigneeIds: [], labelIds: [], dueDate: null, priority: null });
});
