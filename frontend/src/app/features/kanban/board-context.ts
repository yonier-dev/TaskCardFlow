import { Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { RestAuth } from '../../core/auth/auth-http';
import { Session } from '../../core/auth/session';
import { BOARD_ROLE_LABELS } from '../../models/board';
import { Navigation } from '../../shared/ui/navigation/navigation';
import { BoardsState } from '../boards/rest/boards-state';
import { Members } from './members/members';

@Component({
  standalone: true,
  imports: [Navigation, Members, RouterLink],
  styleUrl: './kanban.css',
  template: `
    <app-navigation [showAccount]="true" [showProfile]="false" [showMobileSignOut]="true"
      [initials]="initials()" [accountName]="user()?.name ?? ''" [photo]="user()?.photo ?? null" boardsPath="/boards"
      (signOutRequested)="auth.logout()" />
    <main class="kanban" aria-labelledby="kanban-title" [attr.aria-busy]="state.context().loading">
      @if (context(); as context) {
        <header class="title">
          <h1 id="kanban-title">{{ context.board.name }}</h1>
          <span class="role">{{ roles[context.board.role] }}</span>
        </header>
        @if (context.board.role === 'ADMIN') {
          <div class="management" role="group" aria-label="Gestión del tablero">
            <app-members #members [boardId]="context.board.id" />
            <button #trigger class="ui-button" type="button" (click)="members.open(trigger)">Miembros</button>
          </div>
        }
        <div class="columns" aria-label="Listas activas">
          @for (list of context.lists; track list.id) {
            <section class="list" [attr.aria-labelledby]="'list-' + list.id">
              <header class="list-header">
                <h2 [id]="'list-' + list.id">{{ list.name }}</h2>
                @if (list.wip; as wip) {
                  <span class="counter" [class.wip-full]="wip.full"
                    [attr.aria-label]="wip.activeCount + ' tarjetas' + (wip.limit === null ? ' sin límite' : ', límite ' + wip.limit)">
                    {{ wip.activeCount }}{{ wip.limit === null ? '' : '/' + wip.limit }}
                  </span>
                }
              </header>
              @for (card of list.cards; track card.id) {
                <div class="card">{{ card.title }}</div>
              }
            </section>
          } @empty {
            <p role="status">Este tablero aún no tiene listas.</p>
          }
        </div>
        <p>Las listas y tarjetas están disponibles en solo lectura en esta etapa.</p>
      } @else {
        <h1 id="kanban-title">Tablero Kanban</h1>
        @if (state.context().error) {
          <p class="ui-error" role="alert">{{ state.context().error }}</p>
          <button class="ui-button" type="button" (click)="state.loadContext()">Reintentar</button>
        } @else {
          <p role="status">Cargando tablero…</p>
        }
        <a class="ui-button" routerLink="/boards">Volver a Mis tableros</a>
      }
    </main>
  `,
})
export class BoardContextView {
  readonly state = inject(BoardsState);
  readonly auth = inject(RestAuth);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  readonly context = computed(() => {
    const context = this.state.context().data;
    return context?.board.id.toLowerCase() === this.params().get('boardId')?.toLowerCase() ? context : null;
  });
  readonly user = this.session.user;
  readonly roles = BOARD_ROLE_LABELS;
  readonly initials = computed(() =>
    (this.user()?.name ?? '').split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase());

  constructor() {
    effect((onCleanup) => {
      const id = this.params().get('boardId');
      if (id && this.session.currentGeneration() !== null) {
        onCleanup(untracked(() => this.state.openBoard(id)));
      }
    });
    effect(() => {
      if (!this.user()) void this.router.navigateByUrl('/login', { replaceUrl: true });
      else if (this.state.lost()) {
        void this.router.navigateByUrl('/boards', { replaceUrl: true, info: 'boardUnavailable' });
      }
    });
  }
}
