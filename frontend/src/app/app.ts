import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AUTH_MODE } from './core/auth/auth.models';
import { Session } from './core/auth/session';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styles: [
    '.session-notice { margin: 0; padding: 1rem; text-align: center; }',
    '.session-notice:empty { position: absolute; width: 1px; height: 1px; padding: 0; clip-path: inset(50%); }',
  ],
})
export class App {
  protected readonly session = inject(AUTH_MODE) === 'rest' ? inject(Session) : null;
}
