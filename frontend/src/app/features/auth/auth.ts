import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthMock } from '../../mocks/auth.mock';
import { Navigation } from '../../shared/ui/navigation/navigation';

type Field = 'email' | 'name' | 'password';

@Component({
  standalone: true,
  imports: [Navigation, RouterLink, ReactiveFormsModule],
  templateUrl: './auth.html',
  styleUrl: './auth.css',
})
export class Auth {
  private readonly mock = inject(AuthMock);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loginRequest = new AbortController();

  constructor() {
    this.destroyRef.onDestroy(() => this.loginRequest.abort());
  }
  readonly registering = inject(ActivatedRoute).snapshot.data['registration'] === true;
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
  readonly error = signal('');
  readonly success = signal('');

  clearFeedback(field: Field): void {
    this.fieldErrors.update((errors) => ({ ...errors, [field]: undefined }));
    this.error.set('');
    this.success.set('');
  }

  async submit(formElement: HTMLFormElement): Promise<void> {
    if (this.pending()) return;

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
    if (controls.name.invalid) {
      errors.name = 'Introduce un nombre de hasta 120 caracteres.';
    }
    if (controls.password.invalid) errors.password = 'Introduce tu contraseña.';

    this.fieldErrors.set(errors);
    const firstInvalid = Object.keys(errors)[0];
    if (firstInvalid) {
      formElement.querySelector<HTMLInputElement>('[name="' + firstInvalid + '"]')?.focus();
      return;
    }

    this.pending.set(true);
    try {
      const result = this.registering
        ? await this.mock.register({ email: controls.email.value, name: name.trim(), password })
        : await this.mock.login({ email: controls.email.value, password }, this.loginRequest.signal);

      if (this.destroyRef.destroyed) return;

      if (result === 'duplicate') {
        this.error.set('Ya existe una cuenta de demostración con ese correo.');
      } else if (result === 'invalid') {
        this.error.set('El ID de usuario o la contraseña son incorrectos.');
      } else {
        this.form.reset();
        if (this.registering) {
          this.success.set('Cuenta de demostración creada. Ya puedes iniciar sesión.');
        } else {
          await this.router.navigateByUrl('/boards', { replaceUrl: true });
        }
      }
    } catch {
      this.error.set('No se pudo completar la demostración. Vuelve a intentarlo.');
    } finally {
      this.pending.set(false);
    }
  }
}
