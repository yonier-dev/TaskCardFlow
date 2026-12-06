import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { BoardsMock } from '../mocks/boards.mock';

export const requireActiveBoard: CanActivateFn = (route) =>
  inject(BoardsMock).activeBoard(route.paramMap.get('boardId') ?? '')
    ? true
    : inject(Router).createUrlTree(['/boards']);
