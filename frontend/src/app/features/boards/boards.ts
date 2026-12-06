import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthMock } from '../../mocks/auth.mock';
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
  private readonly auth = inject(AuthMock);
  private readonly store = inject(BoardsMock);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<Dialog>('boardDialog');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private readonly listHeading = viewChild.required<ElementRef<HTMLHeadingElement>>('listHeading');
  private readonly selectedId = signal<string | undefined>(undefined);

  readonly user = this.auth.user;
  readonly archived = signal(false);
  readonly notice = signal('');
  readonly dialogError = signal('');
  readonly operation = signal<{ kind: BoardAction; board?: BoardSummary }>({ kind: 'create' });
  readonly text = computed(() => actionText[this.operation().kind]);
  readonly boards = computed(() => this.store.boards().filter((board) => board.archived === this.archived()));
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

  selectView(archived: boolean): void {
    this.archived.set(archived);
    this.selectedId.set(undefined);
    this.notice.set('');
  }

  selectBoard(board: BoardSummary): void {
    this.selectedId.set(board.id);
  }

  open(kind: BoardAction, trigger: HTMLElement): void {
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

  submit(): void {
    const { kind, board } = this.operation();
    const name = this.form.controls.name.value.trim();
    if (kind === 'create' || kind === 'rename') {
      this.form.controls.name.setValue(name);
      this.form.markAllAsTouched();
      if (this.form.invalid) {
        this.nameInput()?.nativeElement.focus();
        return;
      }
    }

    let saved = false;
    switch (kind) {
      case 'create': {
        const created = this.store.create(name);
        if (created) {
          this.selectedId.set(created.id);
          saved = true;
        }
        break;
      }
      case 'rename':
        saved = !!board && this.store.rename(board.id, name);
        break;
      case 'archive':
      case 'restore':
        saved = !!board && this.store.setArchived(board.id, kind === 'archive');
        break;
    }

    if (!saved) {
      this.dialogError.set('No se pudo guardar el cambio en este tablero.');
      return;
    }

    this.notice.set(this.text().success);
    this.dialog().close();

    if (!this.canManage()) {
      afterNextRender(() => this.listHeading().nativeElement.focus(), { injector: this.injector });
    }
  }

  signOut(): void {
    this.auth.signOut();
    void this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
