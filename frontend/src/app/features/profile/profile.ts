import {
  afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, signal, viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, ReactiveFormsModule, Validators, type ValidatorFn } from '@angular/forms';
import { AUTH_MODE, type SessionUser } from '../../core/auth/auth.models';
import { Session } from '../../core/auth/session';
import { classifyApiError } from '../../core/http/api-error';
import { AuthMock } from '../../mocks/auth.mock';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { normalizeEmail, profilePatch, validPassword, type ProfilePatch } from './profile.dto';
import { ProfileRest } from './profile-rest';

const photoTypes = ['image/jpeg', 'image/png', 'image/webp'];
const photoLimit = 2 * 1024 * 1024;
const passwordLength = (min: number): ValidatorFn => (control) =>
  validPassword(control.value, min) ? null : { length: true };

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [Dialog, ReactiveFormsModule],
  templateUrl: './profile.html',
  styleUrls: ['./profile.css', './password.css'],
})
export class Profile {
  readonly rest = inject(AUTH_MODE) === 'rest';
  private readonly auth = this.rest ? null : inject(AuthMock);
  private readonly api = this.rest ? inject(ProfileRest) : null;
  private readonly session = this.rest ? inject(Session) : null;
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<Dialog>('profileDialog');
  private readonly passwordTrigger = viewChild<ElementRef<HTMLButtonElement>>('passwordTrigger');
  private readonly currentPassword = viewChild<ElementRef<HTMLInputElement>>('currentPassword');
  private currentRead: FileReader | null = null;
  private request: AbortController | null = null;
  private readonly original = signal<SessionUser | null>(null);
  private unconfirmedPatch: Omit<ProfilePatch, 'currentPassword'> | null = null;

  readonly mode = signal<'profile' | 'password'>('profile');
  readonly passwordVisibility = signal({
    current: false,
    next: false,
    confirmation: false,
  });

  togglePassword(field: 'current' | 'next' | 'confirmation'): void {
    if (this.pending()) return;
    this.passwordVisibility.update(value => ({
      ...value,
      [field]: !value[field],
    }));
  }

  private resetPasswordVisibility(): void {
    this.passwordVisibility.set({
      current: false,
      next: false,
      confirmation: false,
    });
  }

  readonly photo = signal<string | null>(null);
  readonly reading = signal(false);
  readonly loading = signal(false);
  readonly pending = signal(false);
  readonly ready = computed(() => this.original() !== null);
  readonly needsRefresh = signal(false);
  readonly error = signal('');
  readonly photoError = signal('');
  readonly notice = signal('');
  readonly passwordNotice = signal('');
  readonly duplicateEmail = signal(false);
  readonly emailPasswordError = signal('');
  readonly passwordError = signal('');
  readonly emailPassword = new FormControl('', { nonNullable: true, validators: [passwordLength(1)] });
  readonly passwordForm = new FormGroup({
    current: new FormControl('', { nonNullable: true, validators: [this.rest ? passwordLength(1) : Validators.required] }),
    next: new FormControl('', { nonNullable: true, validators: [this.rest ? passwordLength(8) : Validators.required] }),
    confirmation: new FormControl('', { nonNullable: true, validators: [this.rest ? passwordLength(8) : Validators.required] }),
  }, {
    validators: (form) => form.get('next')?.value === form.get('confirmation')?.value
      ? null : { mismatch: true },
  });
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120),
        Validators.pattern(/^[^\u0000\uD800-\uDFFF]+$/u)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
  });
  private readonly email = toSignal(this.form.controls.email.valueChanges, { initialValue: '' });
  readonly emailChanged = computed(() => {
    const original = this.original();
    return this.rest && original !== null && normalizeEmail(this.email()) !== normalizeEmail(original.email);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.cancelRequest();
      this.stopReading();
    });
  }

  open(trigger: HTMLElement): void {
    const user = this.api ? this.session?.user() : this.auth?.user();
    if (!user || this.api?.busy()) return;

    this.reset();
    this.notice.set('');
    if (!this.api) this.setProfile(user);
    this.dialog().open(trigger);
    if (this.api) void this.load();
  }

  async load(): Promise<void> {
    if (!this.api || this.request) return;
    const request = new AbortController();
    this.request = request;
    this.loading.set(true);
    this.error.set('');
    try {
      const user = await this.api.load();
      if (!user || request.signal.aborted) return;
      if (this.unconfirmedPatch) {
        this.rebaseDraft(user, this.unconfirmedPatch);
        this.unconfirmedPatch = null;
        this.needsRefresh.set(false);
        this.error.set('Perfil consultado. Revisa el borrador antes de guardar.');
      } else {
        this.setProfile(user);
      }
    } catch {
      if (!request.signal.aborted) this.error.set('No se pudo consultar el perfil. Intenta de nuevo.');
    } finally {
      this.finishRequest(request);
    }
  }

  clearEmailError(): void {
    this.duplicateEmail.set(false);
    if (!this.emailChanged()) {
      this.emailPassword.reset();
      this.emailPasswordError.set('');
    }
  }

  removePhoto(): void {
    if (!this.ready() || this.request || this.needsRefresh()) return;
    this.stopReading();
    this.photo.set(null);
    this.photoError.set('');
  }

  choosePhoto(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.ready() || this.request || this.needsRefresh()) return;

    this.stopReading();
    this.photoError.set('');
    if (!photoTypes.includes(file.type) || file.size > photoLimit || file.size === 0) {
      this.photoError.set('Selecciona una imagen PNG, JPEG o WebP de hasta 2 MiB.');
      return;
    }

    const reader = new FileReader();
    this.currentRead = reader;
    this.reading.set(true);
    reader.onload = () => {
      if (this.currentRead !== reader) return;
      if (typeof reader.result === 'string') this.photo.set(reader.result);
      this.stopReading();
    };
    reader.onerror = () => {
      if (this.currentRead !== reader) return;
      this.photoError.set('No se pudo leer la imagen seleccionada.');
      this.stopReading();
    };
    reader.readAsDataURL(file);
  }

  async saveProfile(formElement: HTMLFormElement): Promise<void> {
    const original = this.original();
    if (!original || this.reading() || this.request || this.api?.busy() || this.needsRefresh()) return;

    const { name, email } = this.form.getRawValue();
    this.form.setValue({ name: name.trim(), email: this.rest ? normalizeEmail(email) : email.trim() });
    this.form.markAllAsTouched();
    this.error.set('');
    this.duplicateEmail.set(false);
    if (this.form.invalid) {
      formElement.querySelector<HTMLElement>('input.ng-invalid')?.focus();
      return;
    }

    const draft = this.draft();
    if (!this.api) {
      const result = this.auth?.updateProfile(draft);
      if (result === 'duplicate') {
        this.duplicateEmail.set(true);
        this.focusField(formElement, '#profile-email');
      } else if (result === 'success') {
        this.saved();
      } else {
        this.error.set('No se pudo guardar el perfil.');
      }
      return;
    }

    const patch = profilePatch(original, draft, this.emailPassword.value);
    if (!Object.keys(patch).length) {
      this.notice.set('No hay cambios en el perfil.');
      this.dialog().close();
      return;
    }
    if (patch.email !== undefined && this.emailPassword.invalid) {
      this.emailPasswordError.set('Introduce tu contraseña actual (1 a 128 caracteres).');
      this.focusField(formElement, '#profile-current-password');
      return;
    }

    const request = this.startMutation();
    this.emailPasswordError.set('');
    this.photoError.set('');
    try {
      const result = await this.api.update(patch);
      if (request.signal.aborted) return;
      if (result.kind === 'saved') this.saved();
      if (result.kind === 'uncertain') {
        if (result.user) {
          this.rebaseDraft(result.user, patch);
          this.error.set('No se pudo confirmar el guardado. Se consultó el perfil actual. Revisa el borrador.');
        } else {
          this.requireRefresh(patch);
        }
      }
    } catch (error) {
      if (!request.signal.aborted) this.showFailure(error, formElement, false);
    } finally {
      this.finishRequest(request);
    }
  }

  openPassword(): void {
    if (!this.ready() || this.request || this.api?.busy() || this.reading() || this.needsRefresh()) return;
    this.mode.set('password');
    this.emailPassword.reset();
    this.emailPasswordError.set('');
    this.resetPasswordVisibility();
    this.passwordForm.reset();
    this.passwordError.set('');
    this.error.set('');
    this.passwordNotice.set('');
    afterNextRender(() => this.currentPassword()?.nativeElement.focus(), { injector: this.injector });
  }

  returnToProfile(): void {
    if (this.rest && this.pending()) return;
    this.cancelRequest();
    this.resetPasswordVisibility();
    this.passwordForm.reset();
    this.error.set('');
    this.mode.set('profile');
    afterNextRender(() => this.passwordTrigger()?.nativeElement.focus(), { injector: this.injector });
  }

  async savePassword(formElement: HTMLFormElement): Promise<void> {
    if (this.request || this.api?.busy()) return;

    this.error.set('');
    this.passwordError.set('');
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid) {
      const firstInvalid = formElement.querySelector<HTMLElement>('input.ng-invalid')
        ?? formElement.querySelector<HTMLElement>('#confirm-password');
      firstInvalid?.focus();
      return;
    }

    const { current, next, confirmation } = this.passwordForm.getRawValue();
    const request = this.startMutation();
    try {
      if (this.api) {
        const result = await this.api.changePassword({
          currentPassword: current, newPassword: next, confirmPassword: confirmation,
        });
        if (!request.signal.aborted && result === 'confirmed') this.dialog().close();
        if (!request.signal.aborted && result === 'uncertain') {
          this.resetPasswordVisibility();
          this.passwordForm.reset();
          this.error.set('No se pudo confirmar el cambio de contraseña. Comprueba tu acceso antes de volver a intentarlo.');
        }
      } else {
        const result = await this.auth?.changePassword(current, next, request.signal);
        if (request.signal.aborted) return;
        if (result === 'success') {
          this.returnToProfile();
          this.passwordNotice.set('Contraseña actualizada.');
        } else {
          this.passwordError.set('La contraseña actual es incorrecta.');
          this.currentPassword()?.nativeElement.focus();
        }
      }
    } catch (error) {
      if (!request.signal.aborted) this.showFailure(error, formElement, true);
    } finally {
      this.finishRequest(request);
    }
  }

  reset(): void {
    this.cancelRequest();
    this.stopReading();
    this.original.set(null);
    this.unconfirmedPatch = null;
    this.needsRefresh.set(false);
    this.form.reset();
    this.emailPassword.reset();
    this.resetPasswordVisibility();
    this.passwordForm.reset();
    this.photo.set(null);
    this.photoError.set('');
    this.error.set('');
    this.emailPasswordError.set('');
    this.passwordError.set('');
    this.passwordNotice.set('');
    this.duplicateEmail.set(false);
    this.mode.set('profile');
  }

  private draft() {
    return { ...this.form.getRawValue(), photo: this.photo() };
  }

  private setProfile(user: SessionUser): void {
    this.original.set(user);
    this.form.reset({ name: user.name, email: user.email });
    this.photo.set(user.photo);
  }

  private rebaseDraft(user: SessionUser, patch: Omit<ProfilePatch, 'currentPassword'>): void {
    this.original.set(user);
    if (patch.name === undefined) this.form.controls.name.setValue(user.name);
    if (patch.email === undefined) this.form.controls.email.setValue(user.email);
    if (patch.photo === undefined) this.photo.set(user.photo);
    this.emailPassword.reset();
  }

  private requireRefresh({ name, email, photo }: ProfilePatch): void {
    this.unconfirmedPatch = { name, email, photo };
    this.needsRefresh.set(true);
    this.emailPassword.reset();
    this.error.set('Consulta el perfil actual antes de volver a guardar.');
  }

  private saved(): void {
    this.notice.set('Perfil actualizado.');
    this.dialog().close();
  }

  private focusField(form: HTMLFormElement, selector: string): void {
    const field = form.querySelector<HTMLElement>(selector);
    if (field) field.focus();
    else afterNextRender(() => form.querySelector<HTMLElement>(selector)?.focus(), { injector: this.injector });
  }

  private showFailure(error: unknown, form: HTMLFormElement, password: boolean): void {
    const failure = classifyApiError(error);
    if (failure.kind === 'forbidden' && failure.code === 'CURRENT_PASSWORD_INVALID') {
      (password ? this.passwordError : this.emailPasswordError).set('La contraseña actual es incorrecta.');
      this.focusField(form, password ? '#current-password' : '#profile-current-password');
    } else if (!password && failure.kind === 'conflict' && failure.code === 'EMAIL_DUPLICATE') {
      this.duplicateEmail.set(true);
      this.focusField(form, '#profile-email');
    } else if (!password && error instanceof HttpErrorResponse && error.status === 413) {
      this.photoError.set('La solicitud supera el tamaño permitido. Elige una imagen más pequeña.');
    } else if (!password && failure.kind === 'validation' && failure.field === 'photo') {
      this.photoError.set('La imagen no es válida. Usa JPEG, PNG o WebP estático de hasta 4096 px por lado.');
    } else if (!password && failure.kind === 'validation' && failure.field === 'currentPassword') {
      this.requireRefresh(profilePatch(this.original()!, this.draft(), ''));
    } else if (failure.kind === 'rateLimited') {
      this.error.set(failure.retryAfter === undefined ? 'Demasiados intentos. Espera antes de reintentar.'
        : 'Demasiados intentos. Espera ' + failure.retryAfter + ' s antes de reintentar.');
    } else {
      this.error.set(password ? 'No se pudo actualizar la contraseña.' : 'No se pudo guardar el perfil.');
    }
  }

  private startMutation(): AbortController {
    const request = new AbortController();
    this.request = request;
    this.pending.set(true);
    return request;
  }

  private finishRequest(request: AbortController): void {
    if (this.request === request) this.cancelRequest();
  }

  private cancelRequest(): void {
    this.request?.abort();
    this.request = null;
    this.loading.set(false);
    this.pending.set(false);
  }

  private stopReading(): void {
    const reader = this.currentRead;
    this.currentRead = null;
    if (reader && reader.readyState === FileReader.LOADING) reader.abort();
    this.reading.set(false);
  }
}
