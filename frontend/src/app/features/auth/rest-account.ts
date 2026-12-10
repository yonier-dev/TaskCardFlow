import { Component, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RestAuth } from '../../core/auth/auth-http';
import { Session } from '../../core/auth/session';
import { Navigation } from '../../shared/ui/navigation/navigation';

@Component({
  standalone: true,
  imports: [Navigation],
  styleUrl: './auth.css',
  template: `
    <app-navigation />
    <main class="access">
      @if (session.user(); as user) {
        <section class="ui-panel auth-panel" aria-labelledby="account-title">
          <h1 id="account-title">Sesión iniciada</h1>
          <p>{{ user.name }} · {{ user.email }}</p>
          <p>Los tableros aún no están disponibles en modo REST.</p>
          <button class="ui-button ui-button--primary" type="button" (click)="auth.logout()">Salir</button>
        </section>
      }
    </main>
  `,
})
export class RestAccount {
  readonly session = inject(Session);
  readonly auth = inject(RestAuth);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      if (!this.session.user()) void this.router.navigateByUrl('/login', { replaceUrl: true });
    });
  }
}
