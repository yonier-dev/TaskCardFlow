import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { PROTECTED_API } from '../../../core/http/auth.interceptor';
import { configuredApiBase } from '../../../core/http/api-url';
import type { ListDetails } from '../../../models/board-list';
import type {
  BoardLabel,
  LabelDetails,
  Checklist,
  ChecklistItem,
} from '../../../models/card-collaboration';
import type { SelectorsDto } from './selectors.dto';
import type { CardDetails } from '../../../models/card';
import { CardDetailDto, CardDto, ListDto, MoveCardDto, MoveResultDto, toCard, toDetail, toList, toMoveResult } from './kanban.dto';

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

  move(cardId: string, move: MoveCardDto) {
    return this.http.patch<MoveResultDto>(this.cardUrl(cardId) + '/mover', move,
      protectedRequest()).pipe(map(toMoveResult));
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

@Injectable({ providedIn: 'root' })
export class CollaborationHttp {
  private readonly http = inject(HttpClient);
  private readonly base = configuredApiBase();

  // EP29: Crear checklist
  createChecklist(cardId: string, name: string) {
    return this.http.post<Checklist>(
      this.url('tarjetas', cardId, '/checklist'),
      { name },
      protectedRequest(),
    );
  }

  // EP30: Renombrar checklist
  renameChecklist(checklistId: string, name: string) {
    return this.http.patch<Checklist>(
      this.url('checklists', checklistId),
      { name },
      protectedRequest(),
    );
  }

  // EP31: Eliminar checklist
  removeChecklist(checklistId: string) {
    return this.remove(this.url('checklists', checklistId));
  }

  // EP32: Crear item
  createItem(checklistId: string, description: string) {
    return this.http.post<ChecklistItem>(
      this.url('checklists', checklistId, '/items'),
      { description },
      protectedRequest(),
    );
  }

  // EP33: Editar item
  editItem(itemId: string, description: string) {
    return this.http.patch<ChecklistItem>(
      this.url('items', itemId),
      { description },
      protectedRequest(),
    );
  }

  // EP34: Cambiar estado del item
  setItemCompleted(itemId: string, completed: boolean) {
    return this.http.patch<ChecklistItem>(
      this.url('items', itemId, '/estado'),
      { completed },
      protectedRequest(),
    );
  }

  // EP35: Eliminar item
  removeItem(itemId: string) {
    return this.remove(this.url('items', itemId));
  }

  // EP36: Publicar comentario
  createComment(cardId: string, content: string) {
    return this.http.post(
      this.url('tarjetas', cardId, '/comentarios'),
      { content },
      protectedRequest(),
    );
  }

  private url(resource: string, id: string, suffix = '') {
    return new URL(
      resource + '/' + encodeURIComponent(id) + suffix,
      this.base,
    ).href;
  }

  private remove(url: string) {
    return this.http.delete(url, {
      ...protectedRequest(),
      responseType: 'text',
      observe: 'response',
    }).pipe(map((response) => {
      if (response.status !== 204) {
        throw new Error('Estado HTTP inesperado.');
      }
    }));
  }
}
