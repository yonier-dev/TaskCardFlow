import {
  afterNextRender, Component, DestroyRef, ElementRef, inject, Injector, signal, viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthMock } from '../../mocks/auth.mock';
import { Dialog } from '../../shared/ui/dialog/dialog';

const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const photoLimit = 2 * 1024 * 1024;

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [Dialog, ReactiveFormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
})
export class Profile {
  private readonly auth = inject(AuthMock);
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<Dialog>('profileDialog');
  private readonly photoInput = viewChild<ElementRef<HTMLInputElement>>('photoInput');
  private readonly passwordTrigger = viewChild<ElementRef<HTMLButtonElement>>('passwordTrigger');
  private readonly currentPassword = viewChild<ElementRef<HTMLInputElement>>('currentPassword');
  private currentRead: FileReader | null = null;
  private passwordRequest: AbortController | null = null;

  readonly mode = signal<'profile' | 'password'>('profile');
  readonly photo = signal<string | null>(null);
  readonly reading = signal(false);
  readonly pending = signal(false);
  readonly error = signal('');
  readonly photoError = signal('');
  readonly notice = signal('');
  readonly passwordNotice = signal('');
  readonly duplicateEmail = signal(false);
  readonly passwordForm = new FormGroup({
    current: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    next: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    confirmation: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  }, {
    validators: (form) => form.get('next')?.value === form.get('confirmation')?.value
      ? null : { mismatch: true },
  });
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.cancelPasswordRequest();
      this.currentRead?.abort();
    });
  }

  open(trigger: HTMLElement): void {
    const user = this.auth.user();
    if (!user) return;

    this.reset();
    this.notice.set('');
    this.form.reset({ name: user.name, email: user.email });
    this.photo.set(user.photo);
    this.dialog().open(trigger);
  }

  choosePhoto(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.photoError.set('');
    if (!photoTypes.includes(file.type) || file.size > photoLimit || file.size === 0) {
      this.photoError.set('Selecciona una imagen PNG, JPEG o WebP de hasta 2 MB.');
      return;
    }

    this.currentRead?.abort();
    const reader = new FileReader();
    this.currentRead = reader;
    this.reading.set(true);
    reader.onload = () => {
      if (this.currentRead !== reader) return;
      if (typeof reader.result === 'string') this.photo.set(reader.result);
      this.finishReading();
    };
    reader.onerror = () => {
      if (this.currentRead !== reader) return;
      this.photoError.set('No se pudo leer la imagen seleccionada.');
      this.finishReading();
    };
    reader.readAsDataURL(file);
  }

  saveProfile(formElement: HTMLFormElement): void {
    if (this.reading()) return;

    const { name, email } = this.form.controls;
    this.form.setValue({ name: name.value.trim(), email: email.value.trim() });
    this.form.markAllAsTouched();
    this.error.set('');
    this.duplicateEmail.set(false);
    if (this.form.invalid) {
      formElement.querySelector<HTMLElement>('input.ng-invalid')?.focus();
      return;
    }

    const result = this.auth.updateProfile({ ...this.form.getRawValue(), photo: this.photo() });
    if (result === 'duplicate') {
      this.duplicateEmail.set(true);
      formElement.querySelector<HTMLElement>('#profile-email')?.focus();
    } else if (result === 'invalid') {
      this.error.set('No se pudo guardar el perfil.');
    } else {
      this.notice.set('Perfil actualizado.');
      this.dialog().close();
    }
  }

  openPassword(): void {
    this.mode.set('password');
    this.passwordForm.reset();
    this.error.set('');
    this.passwordNotice.set('');
    afterNextRender(() => this.currentPassword()?.nativeElement.focus(), { injector: this.injector });
  }

  returnToProfile(): void {
    this.cancelPasswordRequest();
    this.passwordForm.reset();
    this.error.set('');
    this.mode.set('profile');
    afterNextRender(() => this.passwordTrigger()?.nativeElement.focus(), { injector: this.injector });
  }

  async savePassword(formElement: HTMLFormElement): Promise<void> {
    if (this.pending()) return;

    this.error.set('');
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid) {
      const firstInvalid = formElement.querySelector<HTMLElement>('input.ng-invalid')
        ?? formElement.querySelector<HTMLElement>('#confirm-password');
      firstInvalid?.focus();
      return;
    }

    const { current, next } = this.passwordForm.getRawValue();
    const request = new AbortController();
    this.passwordRequest = request;
    this.pending.set(true);
    try {
      const result = await this.auth.changePassword(current, next, request.signal);
      if (request.signal.aborted) return;
      if (result === 'success') {
        this.returnToProfile();
        this.passwordNotice.set('Contraseña actualizada.');
      } else {
        this.error.set('La contraseña actual es incorrecta.');
        this.currentPassword()?.nativeElement.focus();
      }
    } catch {
      if (!request.signal.aborted) this.error.set('No se pudo actualizar la contraseña.');
    } finally {
      if (this.passwordRequest === request) this.cancelPasswordRequest();
    }
  }

  reset(): void {
    this.cancelPasswordRequest();
    this.currentRead?.abort();
    this.finishReading();
    this.form.reset();
    this.passwordForm.reset();
    this.photo.set(null);
    this.photoError.set('');
    this.error.set('');
    this.passwordNotice.set('');
    this.duplicateEmail.set(false);
    this.mode.set('profile');
  }

  private finishReading(): void {
    this.currentRead = null;
    this.reading.set(false);
    const input = this.photoInput()?.nativeElement;
    if (input) input.value = '';
  }

  private cancelPasswordRequest(): void {
    this.passwordRequest?.abort();
    this.passwordRequest = null;
    this.pending.set(false);
  }
}
