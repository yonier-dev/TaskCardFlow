import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AUTH_MODE } from './auth/auth.models';
import { BoardsMock } from '../mocks/boards.mock';

export const requireActiveBoard: CanActivateFn = (route) =>
  inject(AUTH_MODE) === 'demo' && inject(BoardsMock).activeBoard(route.paramMap.get('boardId') ?? '')
    ? true
    : inject(Router).createUrlTree(['/boards']);
