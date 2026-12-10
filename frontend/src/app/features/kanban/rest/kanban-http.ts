import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { PROTECTED_API } from '../../../core/http/auth.interceptor';
import { configuredApiBase } from '../../../core/http/api-url';
import type { ListDetails } from '../../../models/board-list';
import type { BoardLabel, LabelDetails } from '../../../models/card-collaboration';
import type { SelectorsDto } from './selectors.dto';
import type { CardDetails } from '../../../models/card';
import { CardDetailDto, CardDto, ListDto, toCard, toDetail, toList } from './kanban.dto';

function protectedRequest() {
  return { context: new HttpContext().set(PROTECTED_API, true) };
}

@Injectable({ providedIn: 'root' })
export class ListsHttp {
  private readonly http = inject(HttpClient);
  private readonly base = configuredApiBase();

  archived(boardId: string) {
    return this.http.get<ListDto[]>(new URL('tableros/' + encodeURIComponent(boardId) + '/listas/archivadas',
      this.base).href, protectedRequest()).pipe(map((rows) => rows.map(toList)));
  }

  create(boardId: string, details: ListDetails) {
    return this.http.post<ListDto>(new URL('tableros/' + encodeURIComponent(boardId) + '/listas', this.base).href,
      details, protectedRequest()).pipe(map(toList));
  }

  edit(listId: string, changes: Partial<ListDetails>) {
    return this.http.patch<ListDto>(new URL('listas/' + encodeURIComponent(listId), this.base).href,
      changes, protectedRequest()).pipe(map(toList));
  }

  archive(listId: string, archived: boolean) {
    return this.http.patch<ListDto>(new URL('listas/' + encodeURIComponent(listId) + '/archivo', this.base).href,
      { archived }, protectedRequest()).pipe(map(toList));
  }
}

@Injectable({ providedIn: 'root' })
export class CardsHttp {
  private readonly http = inject(HttpClient);
  private readonly base = configuredApiBase();

  detail(cardId: string) {
    return this.http.get<CardDetailDto>(this.cardUrl(cardId), protectedRequest()).pipe(map(toDetail));
  }

  create(listId: string, details: CardDetails) {
    return this.http.post<CardDto>(new URL('listas/' + encodeURIComponent(listId) + '/tarjetas', this.base).href,
      details, protectedRequest()).pipe(map(toCard));
  }

  edit(cardId: string, changes: Partial<CardDetails>) {
    return this.http.patch<CardDto>(this.cardUrl(cardId), changes, protectedRequest()).pipe(map(toCard));
  }

  remove(cardId: string) {
    return this.http.delete(this.cardUrl(cardId), {
      ...protectedRequest(), responseType: 'text', observe: 'response',
    }).pipe(map((response) => {
      if (response.status !== 204) throw new Error('Estado HTTP inesperado.');
    }));
  }

  replaceSelectors(cardId: string, revision: string, data: SelectorsDto) {
    return this.http.put<CardDto>(this.cardUrl(cardId) + '/selectores', data, {
      ...protectedRequest(), headers: { 'If-Match': '"' + revision + '"' },
    }).pipe(map(toCard));
  }

  private cardUrl(cardId: string) {
    return new URL('tarjetas/' + encodeURIComponent(cardId), this.base).href;
  }
}

@Injectable({ providedIn: 'root' })
export class LabelsHttp {
  private readonly http = inject(HttpClient);
  private readonly base = configuredApiBase();

  create(boardId: string, data: LabelDetails) {
    return this.http.post<BoardLabel>(new URL('tableros/' + encodeURIComponent(boardId) + '/etiquetas',
      this.base).href, data, protectedRequest());
  }

  edit(id: string, data: Partial<LabelDetails>) {
    return this.http.patch<BoardLabel>(this.url(id), data, protectedRequest());
  }

  remove(id: string) {
    return this.http.delete(this.url(id), {
      ...protectedRequest(), responseType: 'text', observe: 'response',
    }).pipe(map((response) => {
      if (response.status !== 204) throw new Error('Estado HTTP inesperado.');
    }));
  }

  private url(id: string) {
    return new URL('etiquetas/' + encodeURIComponent(id), this.base).href;
  }
}
