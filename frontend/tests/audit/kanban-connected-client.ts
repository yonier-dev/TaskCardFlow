import '@angular/compiler';
import type { TestContext } from 'node:test';
import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { createEnvironmentInjector, ɵChangeDetectionScheduler, ɵEffectScheduler } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthHttp, RestAuth } from '../../src/app/core/auth/auth-http';
import { Session } from '../../src/app/core/auth/session';
import { API_BASE_URL } from '../../src/app/core/http/api-url';
import { authInterceptor } from '../../src/app/core/http/auth.interceptor';
import { BoardsHttp } from '../../src/app/features/boards/rest/boards-http';
import { BoardsState } from '../../src/app/features/boards/rest/boards-state';
import { CardsHttp, CollaborationHttp, LabelsHttp, ListsHttp } from '../../src/app/features/kanban/rest/kanban-http';
import { KanbanState } from '../../src/app/features/kanban/rest/kanban-state';
import { SelectorEditor } from '../../src/app/features/kanban/rest/selector-editor';

export const origin = 'http://127.0.0.1:' + (process.env['KAN33_FIXTURE_PORT'] ?? '3000');
const base = origin + '/api/v1';

export function client(t: TestContext) {
  const pending = new Set<{ run(): void }>();
  const schedule = (task: { run(): void }) => {
    pending.add(task);
    queueMicrotask(() => { if (pending.delete(task)) task.run(); });
  };
  const writes: string[] = [];
  let loseMoveResponse = false;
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
            if (loseMoveResponse && authorized.url.endsWith('/mover')) {
              loseMoveResponse = false;
              throw new HttpErrorResponse({ status: 0 });
            }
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
    writes, loseNextMoveResponse: () => { loseMoveResponse = true; }, auth: injector.get(RestAuth), session: injector.get(Session), boards: injector.get(BoardsHttp),
    boardState: injector.get(BoardsState), lists: injector.get(ListsHttp), cards: injector.get(CardsHttp),
    labels: injector.get(LabelsHttp), state: injector.get(KanbanState),
    editor: () => injector.runInContext(() => new SelectorEditor()),
  };
}
