import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthMock } from '../../mocks/auth.mock';
import { AUTH_MODE } from '../../core/auth/auth.models';
import { RestAuth } from '../../core/auth/auth-http';
import { Session } from '../../core/auth/session';
import { BoardsState } from './rest/boards-state';
import { BoardsMock } from '../../mocks/boards.mock';
import { BOARD_NAME_MAX_LENGTH, BoardSummary } from '../../models/board';
import { Profile } from '../profile/profile';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { Navigation } from '../../shared/ui/navigation/navigation';

type BoardAction = 'create' | 'rename' | 'archive' | 'restore';

const actionText = {
  create: { title: 'Crear tablero', button: 'Crear tablero', success: 'Tablero creado.' },
  rename: { title: 'Editar tablero', button: 'Guardar cambios', success: 'Nombre actualizado.' },
  archive: { title: 'Archivar tablero', button: 'Archivar', success: 'Tablero archivado.' },
  restore: { title: 'Restaurar tablero', button: 'Restaurar', success: 'Tablero restaurado.' },
} satisfies Record<BoardAction, { title: string; button: string; success: string }>;

@Component({
  standalone: true,
  imports: [Dialog, Navigation, Profile, ReactiveFormsModule, RouterLink],
  templateUrl: './boards.html',
  styleUrl: './boards.css',
})
export class Boards {
  readonly rest = inject(AUTH_MODE) === 'rest';
  readonly state = this.rest ? inject(BoardsState) : null;
  private readonly session = this.rest ? inject(Session) : null;
  private readonly restAuth = this.rest ? inject(RestAuth) : null;
  private readonly auth = this.rest ? null : inject(AuthMock);
  private readonly store = this.rest ? null : inject(BoardsMock);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<Dialog>('boardDialog');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly listHeading = viewChild.required<ElementRef<HTMLHeadingElement>>('listHeading');
  private readonly selectedId = signal<string | undefined>(undefined);

  readonly user = computed(() => this.session?.user() ?? this.auth?.user() ?? null);
  readonly archived = signal(false);
  readonly notice = signal(this.router.currentNavigation()?.extras.info === 'boardUnavailable'
    ? 'El tablero no está disponible.' : '');
  readonly dialogError = signal('');
  readonly operation = signal<{ kind: BoardAction; board?: BoardSummary }>({ kind: 'create' });
  readonly text = computed(() => actionText[this.operation().kind]);
  readonly boards = computed(() => (this.state?.inventory().data ?? this.store?.boards() ?? []).filter((board) => board.archived === this.archived()));
  readonly selected = computed(() =>
    this.boards().find((board) => board.id === this.selectedId()) ?? this.boards()[0],
  );
  readonly canManage = computed(() => this.selected()?.role === 'ADMIN');
  readonly initials = computed(() =>
    (this.user()?.name ?? '').split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase(),
  );

  readonly maxLength = BOARD_NAME_MAX_LENGTH;
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(BOARD_NAME_MAX_LENGTH)],
    }),
  });

  constructor() {
    if (this.state) {
      void this.state.loadInventory();
      effect((onCleanup) => {
        if (this.user() || this.session?.passwordChangePending()) return;
        const redirect = () => void this.router.navigateByUrl('/login', { replaceUrl: true });
        if (this.session?.notice() === 'passwordChanged') {
          const render = afterNextRender(redirect, { injector: this.injector });
          onCleanup(() => render.destroy());
        } else {
          redirect();
        }
      });
    }
  }

  selectView(archived: boolean): void {
    this.archived.set(archived);
    this.selectedId.set(undefined);
    this.notice.set('');
  }

  selectBoard(board: BoardSummary): void {
    this.selectedId.set(board.id);
  }

  open(kind: BoardAction, trigger: HTMLElement): void {
    if (this.state?.boardSaving()) return;
    const board = kind === 'create' ? undefined : this.selected();
    if (kind !== 'create' && board?.role !== 'ADMIN') return;

    this.operation.set({ kind, board });
    this.dialogError.set('');
    this.form.reset();
    afterNextRender(() => {
      this.dialog().open(trigger);
      this.nameInput()?.nativeElement.focus();
    }, { injector: this.injector });
  }

  async submit(): Promise<void> {
    if (this.state?.boardSaving()) return;
    const { kind, board } = this.operation();
    const name = this.form.controls.name.value.trim();
    if (kind === 'create' || kind === 'rename') {
      this.form.controls.name.setValue(name);
      this.form.markAllAsTouched();
      if (this.form.invalid || (this.rest && /[\u0000\uD800-\uDFFF]/u.test(name))) {
        this.nameInput()?.nativeElement.focus();
        return;
      }
    }

    if (this.state) {
      const result = await this.state.saveBoard(kind, name, board);
      if (this.destroyRef.destroyed) return;
      if (!result.saved) {
        this.dialogError.set(result.error ?? 'No se pudo guardar el cambio en este tablero.');
        return;
      }
      if (kind === 'create') this.selectedId.set(result.board?.id);
      this.complete();
      return;
    }

    let saved = false;
    switch (kind) {
      case 'create': {
        const created = this.store!.create(name);
        if (created) {
          this.selectedId.set(created.id);
          saved = true;
        }
        break;
      }
      case 'rename':
        saved = !!board && this.store!.rename(board.id, name);
        break;
      case 'archive':
      case 'restore':
        saved = !!board && this.store!.setArchived(board.id, kind === 'archive');
        break;
    }

    if (!saved) {
      this.dialogError.set('No se pudo guardar el cambio en este tablero.');
      return;
    }

    this.complete();
  }

  private complete(): void {
    this.notice.set(this.text().success);
    this.dialog().close();

    if (!this.canManage()) {
      afterNextRender(() => this.listHeading().nativeElement.focus(), { injector: this.injector });
    }
  }

  signOut(): void {
    if (this.restAuth) {
      void this.restAuth.logout();
      return;
    }
    this.auth?.signOut();
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
