import { DOCUMENT } from '@angular/common';
import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { Session, SessionCredential, SessionNotice } from '../auth/session';
import { API_BASE_URL, configuredApiBase, isApiRequest } from './api-url';

export const PROTECTED_API = new HttpContextToken(() => false);
export const UNAUTHORIZED_NOTICE = new HttpContextToken<SessionNotice>(() => 'expired');
export const LOGOUT_CREDENTIAL = new HttpContextToken<SessionCredential | null>(() => null);

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!inject(API_BASE_URL)) return next(request);
  const base = configuredApiBase();
  const target = new URL(request.url, inject(DOCUMENT).baseURI);
  const api = isApiRequest(target, base);
  const publicAuth = /^auth\/(login|registro)\/?$/i.test(target.pathname.slice(base.pathname.length));
  const session = api && !publicAuth && request.context.get(PROTECTED_API) ? inject(Session) : null;
  const logout = target.pathname === base.pathname + 'auth/logout';
  const credential = session && ((logout && request.context.get(LOGOUT_CREDENTIAL)) || session.credential());

  if (!api) return next(request.clone({ headers: request.headers.delete('Authorization') }));
  let headers = request.headers.delete('Authorization');
  if (credential) headers = headers.set('Authorization', 'Bearer ' + credential.token);
  return next(request.clone({
    headers, credentials: 'omit', withCredentials: false, redirect: 'error',
  })).pipe(tap({
    error: (error: unknown) => {
      if (credential && error instanceof HttpErrorResponse && error.status === 401) {
        session?.invalidate(credential.generation, request.context.get(UNAUTHORIZED_NOTICE));
      }
    },
  }));
};
