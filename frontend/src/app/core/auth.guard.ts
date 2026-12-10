import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthMock } from '../mocks/auth.mock';
import { AUTH_MODE } from './auth/auth.models';
import { Session } from './auth/session';

export const requireSession: CanActivateFn = () => {
  const current = inject(AUTH_MODE) === 'rest'
    ? inject(Session).credential()
    : inject(AuthMock).user();
  return current ? true : inject(Router).createUrlTree(['/login']);
};
