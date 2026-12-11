import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AUTH_ACTIONS, AUTH_MODE } from '../../core/auth/auth.models';
import { Session } from '../../core/auth/session';
import { classifyApiError } from '../../core/http/api-error';

type Field = 'email' | 'name' | 'password';

@Component({
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule],
  templateUrl: './auth.html',
  styleUrls: ['./auth.css', './auth-preview.css', './auth-form.css'],
})
export class Auth {
  private readonly auth = inject(AUTH_ACTIONS);
  private readonly rest = inject(AUTH_MODE) === 'rest';
  private readonly session = this.rest ? inject(Session) : null;
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly request = new AbortController();
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.request.abort();
      clearTimeout(this.retryTimer);
    });
  }
  readonly registering = inject(ActivatedRoute).snapshot.data['registration'] === true;
  readonly showPasswordHint = this.registering && this.rest;
  readonly title = this.registering ? 'Registro' : 'Iniciar sesión';
  readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    name: new FormControl('', {
      nonNullable: true,
      validators: this.registering ? [Validators.required, Validators.pattern(/\S/), Validators.maxLength(120)] : [],
    }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  readonly fieldErrors = signal<Partial<Record<Field, string>>>({});
  readonly pending = signal(false);
  readonly passwordVisible = signal(false);
  readonly error = signal('');
  readonly success = signal(this.router.currentNavigation()?.extras.info === 'registered'
    ? 'Cuenta creada. Ya puedes iniciar sesión.' : '');
  readonly rateLimited = signal(false);
  readonly sessionFeedback = computed(() => {
    switch (this.session?.notice()) {
      case 'passwordChangeUnconfirmed': return 'No se pudo confirmar el cambio de contraseña y la sesión terminó. Vuelve a iniciar sesión.';
      case 'expired': return 'La sesión terminó. Inicia sesión de nuevo.';
      case 'closing': return 'Se cerró el acceso local. Confirmando revocación…';
      case 'revoked': return 'Sesión cerrada.';
      case 'revocationUnconfirmed': return 'Se cerró el acceso local. La revocación de la sesión no se pudo confirmar.';
      default: return '';
    }
  });

  clearFeedback(field: Field): void {
    this.fieldErrors.update((errors) => ({ ...errors, [field]: undefined }));
    this.error.set('');
    this.success.set('');
  }

  async submit(formElement: HTMLFormElement): Promise<void> {
    if (this.pending() || this.rateLimited()) return;

    this.error.set('');
    this.success.set('');
    const { email, name, password } = this.form.getRawValue();
    const { controls } = this.form;
    controls.email.setValue(email.trim());
    const errors: Partial<Record<Field, string>> = {};

    if (controls.email.hasError('required')) {
      errors.email = 'Introduce tu correo electrónico como ID de usuario.';
    } else if (controls.email.invalid) {
      errors.email = 'Introduce un correo electrónico válido de hasta 254 caracteres.';
    }
    if (controls.name.invalid || (this.rest && this.registering && /[\u0000\uD800-\uDFFF]/u.test(name))) {
      errors.name = 'Introduce un nombre de hasta 120 caracteres.';
    }
    if (controls.password.invalid) {
      errors.password = 'Introduce tu contraseña.';
    } else if (this.rest) {
      const points = [...password].length;
      const minimum = this.registering ? 8 : 1;
      if (points < minimum || points > 128 || /[\u0000\uD800-\uDFFF]/u.test(password)) {
        errors.password = 'Introduce una contraseña válida de ' + minimum + ' a 128 caracteres.';
      }
    }

    this.fieldErrors.set(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      formElement.querySelector<HTMLInputElement>('[name="' + firstInvalid + '"]')?.focus();
      return;
    }

    this.pending.set(true);
    try {
      const result = this.registering
        ? await this.auth.register({ email: controls.email.value, name: name.trim(), password }, this.request.signal)
        : await this.auth.login({ email: controls.email.value, password }, this.request.signal);

      if (this.destroyRef.destroyed || result === 'cancelled') return;

      if (result === 'duplicate') {
        this.error.set('Ya existe una cuenta de demostración con ese correo.');
      } else if (result === 'invalid') {
        this.error.set('El ID de usuario o la contraseña son incorrectos.');
      } else {
        this.form.reset();
        this.passwordVisible.set(false);
        if (this.registering && this.rest) {
          await this.router.navigateByUrl('/login', { replaceUrl: true, info: 'registered' });
        } else if (this.registering) {
          this.success.set('Cuenta de demostración creada. Ya puedes iniciar sesión.');
        } else {
          await this.router.navigateByUrl('/boards', { replaceUrl: true });
        }
      }
    } catch (error) {
      if (!this.destroyRef.destroyed) this.showRequestError(error, formElement);
    } finally {
      this.pending.set(false);
    }
  }
  private showRequestError(error: unknown, formElement: HTMLFormElement): void {
    if (!this.rest) {
      this.error.set('No se pudo completar la demostración. Vuelve a intentarlo.');
      return;
    }

    this.form.controls.password.setValue('');
    this.passwordVisible.set(false);
    const failure = classifyApiError(error);
    if (failure.kind === 'unauthenticated' && failure.code === 'INVALID_CREDENTIALS' && !this.registering) {
      this.error.set('El ID de usuario o la contraseña son incorrectos.');
    } else if (failure.kind === 'conflict' && failure.code === 'EMAIL_DUPLICATE') {
      this.fieldErrors.set({ email: 'Ya existe una cuenta con ese correo.' });
      formElement.querySelector<HTMLInputElement>('[name="email"]')?.focus();
    } else if (failure.kind === 'validation') {
      const field = failure.field;
      if (field === 'email' || field === 'password' || (field === 'name' && this.registering)) {
        this.fieldErrors.set({ [field]: 'Revisa el valor de este campo.' });
        formElement.querySelector<HTMLInputElement>('[name="' + field + '"]')?.focus();
      } else {
        this.error.set('Revisa los datos del formulario.');
      }
    } else if (failure.kind === 'rateLimited') {
      const seconds = failure.retryAfter;
      this.error.set(seconds === undefined
        ? 'Demasiados intentos. Espera antes de volver a intentarlo.'
        : 'Demasiados intentos. Espera ' + seconds + ' s antes de volver a intentarlo.');
      if (seconds && seconds > 0) {
        this.rateLimited.set(true);
        const deadline = Date.now() + seconds * 1000;
        const wait = () => {
          const remaining = deadline - Date.now();
          if (remaining <= 0) this.rateLimited.set(false);
          else this.retryTimer = setTimeout(wait, Math.min(remaining, 2_147_483_647));
        };
        wait();
      }
    } else if (failure.kind === 'network') {
      this.error.set('No se pudo confirmar la solicitud. Comprueba la conexión antes de volver a intentarlo.');
    } else {
      this.error.set('No se pudo completar la solicitud. Vuelve a intentarlo más tarde.');
    }
  }
}
