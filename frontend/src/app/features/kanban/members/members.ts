import { afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, input, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { BoardMember, BoardRole, BOARD_ROLES, BOARD_ROLE_LABELS } from '../../../models/board';
import { AUTH_MODE } from '../../../core/auth/auth.models';
import { BoardsState } from '../../boards/rest/boards-state';
import { BoardsMock, MembershipResult } from '../../../mocks/boards.mock';
import { Dialog } from '../../../shared/ui/dialog/dialog';

type MemberAction = 'list' | 'role' | 'remove';

const errors: Record<Exclude<MembershipResult, 'success'>, string> = {
  forbidden: 'Esta operación requiere permisos de administrador del tablero activo.',
  unknownUser: 'No hay una cuenta registrada con ese correo.',
  duplicate: 'Esta cuenta ya pertenece al tablero.',
  creator: 'La membresía de la persona que creó el tablero está protegida.',
  notFound: 'Esta cuenta ya no pertenece al tablero.',
  invalidRole: 'Selecciona un rol válido.',
};

@Component({
  selector: 'app-members',
  standalone: true,
  imports: [Dialog, ReactiveFormsModule],
  templateUrl: './members.html',
  styleUrl: './members.css',
})
export class Members {
  readonly state = inject(AUTH_MODE) === 'rest' ? inject(BoardsState) : null;
  private readonly boards = this.state ? null : inject(BoardsMock);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<Dialog>('membersDialog');
  private readonly heading = viewChild.required<ElementRef<HTMLHeadingElement>>('membersHeading');
  private readonly emailInput = viewChild<ElementRef<HTMLInputElement>>('memberEmail');
  private readonly roleInput = viewChild<ElementRef<HTMLSelectElement>>('roleInput');
  private readonly cancelRemove = viewChild<ElementRef<HTMLButtonElement>>('cancelRemove');

  readonly boardId = input.required<string>();
  readonly roster = computed(() => this.state?.members().data ?? this.boards?.membersFor(this.boardId()) ?? []);
  readonly pending = computed(() => this.state?.memberSaving() ?? false);
  private readonly admin = computed(() => this.state
    ? this.state.context().data?.board.id === this.boardId() && this.state.context().data?.board.role === 'ADMIN'
    : this.boards?.activeBoard(this.boardId())?.role === 'ADMIN');
  readonly view = signal<MemberAction>('list');
  readonly selected = signal<BoardMember | undefined>(undefined);
  readonly error = signal('');
  readonly notice = signal('');
  readonly title = computed(() => ({
    list: 'Miembros del tablero', role: 'Editar rol', remove: 'Retirar miembro',
  })[this.view()]);
  readonly roles = BOARD_ROLES;
  readonly roleLabels = BOARD_ROLE_LABELS;
  readonly add = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    role: new FormControl<BoardRole>('MIEMBRO', { nonNullable: true }),
  });
  readonly nextRole = new FormControl<BoardRole>('MIEMBRO', { nonNullable: true });

  open(trigger: HTMLElement): void {
    if (!this.admin() || this.pending()) return;

    this.view.set('list');
    this.selected.set(undefined);
    this.add.reset();
    this.error.set('');
    this.notice.set('');
    this.dialog().open(trigger);
    void this.state?.openRoster(this.boardId());
  }

  async addMember(): Promise<void> {
    if (!this.admin() || this.pending()) return;
    const email = this.add.controls.email;
    email.setValue(email.value.trim());
    email.markAsTouched();
    this.error.set('');
    this.notice.set('');
    if (this.add.invalid) {
      this.emailInput()?.nativeElement.focus();
      return;
    }

    if (this.state) {
      const result = await this.state.add(this.boardId(), email.value, this.add.controls.role.value);
      if (this.destroyRef.destroyed) return;
      if (this.showRestResult(result, 'Miembro incorporado.')) this.add.reset();
      else this.emailInput()?.nativeElement.focus();
      return;
    }
    if (this.showResult(this.boards!.addMember(this.boardId(), email.value, this.add.controls.role.value),
      'Miembro incorporado.')) {
      this.add.reset();
    } else {
      this.emailInput()?.nativeElement.focus();
    }
  }

  begin(action: 'role' | 'remove', member: BoardMember): void {
    if (member.isCreator || !this.admin() || this.pending()) return;

    this.selected.set(member);
    this.nextRole.setValue(member.role);
    this.error.set('');
    this.notice.set('');
    this.view.set(action);
    afterNextRender(() => {
      const field = action === 'role' ? this.roleInput() : this.cancelRemove();
      field?.nativeElement.focus();
    }, { injector: this.injector });
  }

  async updateRole(): Promise<void> {
    const member = this.selected();
    if (!member || !this.admin() || this.pending()) return;

    if (this.state) {
      const result = await this.state.changeRole(this.boardId(), member, this.nextRole.value);
      if (!this.destroyRef.destroyed && this.showRestResult(result, 'Rol actualizado.')) this.returnToList();
      return;
    }
    const result = this.boards!.changeMemberRole(this.boardId(), member.userId, this.nextRole.value);
    if (this.showResult(result, 'Rol actualizado.')) this.returnToList();
  }

  async confirmRemoval(): Promise<void> {
    const member = this.selected();
    if (!member || !this.admin() || this.pending()) return;

    if (this.state) {
      const result = await this.state.remove(this.boardId(), member);
      if (!this.destroyRef.destroyed && this.showRestResult(result, 'Miembro retirado.')) this.returnToList();
      return;
    }
    const result = this.boards!.removeMember(this.boardId(), member.userId);
    if (this.showResult(result, 'Miembro retirado.')) this.returnToList();
  }

  returnToList(): void {
    this.error.set('');
    this.selected.set(undefined);
    this.view.set('list');
    if (!this.admin()) {
      this.dialog().close();
      return;
    }
    afterNextRender(() => this.heading().nativeElement.focus(), { injector: this.injector });
  }

  closeRoster(): void {
    this.state?.closeRoster(this.boardId());
  }

  private showRestResult(result: { saved: boolean; error?: string }, success: string): boolean {
    this.error.set(result.error ?? '');
    this.notice.set(result.saved ? success : '');
    return result.saved;
  }

  private showResult(result: MembershipResult, success: string): boolean {
    this.error.set(result === 'success' ? '' : errors[result]);
    this.notice.set(result === 'success' ? success : '');
    return result === 'success';
  }
}
