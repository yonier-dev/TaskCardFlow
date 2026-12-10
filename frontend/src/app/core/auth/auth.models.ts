import { InjectionToken } from '@angular/core';

export type AuthMode = 'demo' | 'rest';

export const AUTH_MODE = new InjectionToken<AuthMode>('AUTH_MODE');

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

export interface SessionUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly photo: string | null;
}

export interface AuthActions {
  register(input: RegisterInput, signal: AbortSignal): Promise<'success' | 'duplicate' | 'invalid' | 'cancelled'>;
  login(input: LoginInput, signal: AbortSignal): Promise<'success' | 'invalid' | 'cancelled' | 'duplicate'>;
}

export const AUTH_ACTIONS = new InjectionToken<AuthActions>('AUTH_ACTIONS');
