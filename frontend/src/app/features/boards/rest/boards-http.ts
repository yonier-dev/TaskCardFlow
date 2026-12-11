import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { PROTECTED_API } from '../../../core/http/auth.interceptor';
import { configuredApiBase } from '../../../core/http/api-url';
import type { BoardRole } from '../../../models/board';
import { BoardActivityDto, BoardMetricsDto, BoardSummaryDto, KanbanDto, MemberDto, toBoard, toBoardContext, toMember } from './board.dto';

@Injectable({ providedIn: 'root' })
export class BoardsHttp {
  private readonly http = inject(HttpClient);
  private readonly base = configuredApiBase();

  inventory() {
    return this.http.get<BoardSummaryDto[]>(this.url(), this.options()).pipe(map((rows) => rows.map(toBoard)));
  }

  create(name: string) {
    return this.http.post<BoardSummaryDto>(this.url(), { name: name.trim() }, this.options()).pipe(map(toBoard));
  }

  rename(boardId: string, name: string) {
    return this.http.patch<BoardSummaryDto>(this.url(boardId), { name: name.trim() }, this.options()).pipe(map(toBoard));
  }

  archive(boardId: string, archived: boolean) {
    return this.http.patch<BoardSummaryDto>(this.url(boardId, 'archivo'), { archived }, this.options()).pipe(map(toBoard));
  }

  kanban(boardId: string) {
    return this.http.get<KanbanDto>(this.url(boardId, 'kanban'), this.options()).pipe(map(toBoardContext));
  }

  history(boardId: string) {
    return this.http.get<BoardActivityDto[]>(this.url(boardId, 'historial'), this.options());
  }

  metrics(boardId: string) {
    return this.http.get<BoardMetricsDto>(this.url(boardId, 'metricas'), this.options());
  }

  members(boardId: string) {
    return this.http.get<MemberDto[]>(this.url(boardId, 'miembros'), this.options()).pipe(map((rows) => rows.map(toMember)));
  }

  addMember(boardId: string, email: string, role: BoardRole) {
    return this.http.post<MemberDto>(this.url(boardId, 'miembros'),
      { email: email.trim().toLowerCase(), role }, this.options()).pipe(map(toMember));
  }

  changeRole(boardId: string, userId: string, role: BoardRole) {
    return this.http.patch<MemberDto>(this.url(boardId, 'miembros', userId), { role }, this.options()).pipe(map(toMember));
  }

  removeMember(boardId: string, userId: string) {
    return this.http.delete(this.url(boardId, 'miembros', userId), {
      ...this.options(), observe: 'response', responseType: 'text',
    }).pipe(map((response) => {
      if (response.status !== 204) throw new Error('Estado HTTP inesperado.');
      return null;
    }));
  }

  private url(...segments: string[]): string {
    return new URL(['tableros', ...segments.map((segment) => encodeURIComponent(segment))].join('/'), this.base).href;
  }

  private options() {
    return { context: new HttpContext().set(PROTECTED_API, true) };
  }
}
