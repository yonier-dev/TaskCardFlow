import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthMock } from '../mocks/auth.mock';

export const requireDemoSession: CanActivateFn = () =>
  inject(AuthMock).user() ? true : inject(Router).createUrlTree(['/login']);
