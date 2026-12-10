import { HttpClient, HttpContext, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom, fromEvent, map, takeUntil, timeout } from 'rxjs';
import { LOGOUT_CREDENTIAL, PROTECTED_API } from '../http/auth.interceptor';
import { configuredApiBase } from '../http/api-url';
import { loginRequest, LoginDto, registerRequest, UserDto, userFromDto, validateLogin } from './auth.dto';
import type { AuthActions, LoginInput, RegisterInput } from './auth.models';
import { Session, SessionCredential } from './session';

function expectStatus<T>(response: HttpResponse<T>, status: number): T | null {
  if (response.status !== status) throw new Error('Estado HTTP inesperado.');
  return response.body;
}

function untilAborted<T>(request: Observable<T>, signal: AbortSignal): Promise<T | null> {
  if (signal.aborted) return Promise.resolve(null);
  return firstValueFrom(request.pipe(takeUntil(fromEvent(signal, 'abort'))), { defaultValue: null });
}

@Injectable({ providedIn: 'root' })
export class AuthHttp {
  private readonly http = inject(HttpClient);
  private readonly base = configuredApiBase();

  register(input: RegisterInput) {
    return this.http.post<UserDto>(new URL('auth/registro', this.base).href, registerRequest(input),
      { observe: 'response' }).pipe(map((response) => userFromDto(expectStatus(response, 201)!)));
  }

  login(input: LoginInput) {
    return this.http.post<LoginDto>(new URL('auth/login', this.base).href, loginRequest(input),
      { observe: 'response' }).pipe(map((response) => validateLogin(expectStatus(response, 200)!)));
  }

  logout(credential: SessionCredential) {
    const context = new HttpContext().set(PROTECTED_API, true).set(LOGOUT_CREDENTIAL, credential);
    return this.http.post(new URL('auth/logout', this.base).href, null, {
      context, observe: 'response', responseType: 'text',
    }).pipe(timeout(10_000), map((response) => {
      expectStatus(response, 204);
    }));
  }
}

@Injectable({ providedIn: 'root' })
export class RestAuth implements AuthActions {
  private readonly api = inject(AuthHttp);
  private readonly session = inject(Session);

  async register(input: RegisterInput, signal: AbortSignal) {
    const user = await untilAborted(this.api.register(input), signal);
    return user && !signal.aborted ? 'success' as const : 'cancelled' as const;
  }

  async login(input: LoginInput, signal: AbortSignal) {
    const attempt = this.session.beginLogin();
    const data = await untilAborted(this.api.login(input), signal);
    return data && !signal.aborted && this.session.establish(attempt, data)
      ? 'success' as const : 'cancelled' as const;
  }

  async logout(): Promise<void> {
    const credential = this.session.credential();
    const generation = this.session.clear(credential ? 'closing' : null);
    if (!credential) return;
    try {
      await firstValueFrom(this.api.logout(credential));
      this.session.finishLogout(generation, true);
    } catch {
      this.session.finishLogout(generation, false);
    }
  }
}
