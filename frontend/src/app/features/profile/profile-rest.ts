import { HttpClient, HttpContext, HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { UserDto, userFromDto } from '../../core/auth/auth.dto';
import type { SessionUser } from '../../core/auth/auth.models';
import { Session } from '../../core/auth/session';
import { configuredApiBase } from '../../core/http/api-url';
import { PROTECTED_API, UNAUTHORIZED_NOTICE } from '../../core/http/auth.interceptor';
import type { PasswordChange, ProfilePatch } from './profile.dto';

export type ProfileResult =
  | { kind: 'saved'; user: SessionUser }
  | { kind: 'uncertain'; user: SessionUser | null }
  | { kind: 'cancelled' };

function uncertain(error: unknown): boolean {
  return !(error instanceof HttpErrorResponse) || error.status === 0
    || (error.status >= 200 && error.status < 300) || error.status >= 500;
}

@Injectable({ providedIn: 'root' })
export class ProfileRest {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  private readonly url = new URL('usuarios/me', configuredApiBase()).href;
  private readonly active = signal<number | null>(null);
  readonly busy = () => this.active() !== null && this.active() === this.session.currentGeneration();

  load(): Promise<SessionUser | null> {
    return this.run(null, (generation) => this.read(generation));
  }

  update(patch: ProfilePatch): Promise<ProfileResult> {
    return this.run<ProfileResult>({ kind: 'cancelled' }, async (generation) => {
      try {
        const response = await firstValueFrom(this.http.patch<UserDto>(this.url, patch, this.options()).pipe(timeout(12_000)));
        const user = this.acceptUser(response, generation);
        return user ? { kind: 'saved', user } : { kind: 'cancelled' };
      } catch (error) {
        if (!uncertain(error)) throw error;
        const user = await this.reconcile(generation);
        if (this.session.currentGeneration() !== generation) return { kind: 'cancelled' };
        return { kind: 'uncertain', user };
      }
    });
  }

  changePassword(change: PasswordChange): Promise<'confirmed' | 'uncertain' | void> {
    return this.run<'confirmed' | 'uncertain' | void>(undefined, async (generation) => {
      this.session.beginPasswordChange(generation);
      try {
        const response = await firstValueFrom(this.http.patch(this.url + '/password', change, {
          ...this.options(), responseType: 'text',
        }).pipe(timeout(12_000)));
        if (response.status !== 204) throw new Error('Estado HTTP inesperado.');
        return this.session.confirmPasswordChange(generation) ? 'confirmed' : undefined;
      } catch (error) {
        if (!uncertain(error)) throw error;
        await this.reconcile(generation, true);
        if (this.session.currentGeneration() === generation) return 'uncertain';
        return undefined;
      } finally {
        this.session.finishPasswordChange(generation);
      }
    });
  }

  private async run<T>(cancelled: T, work: (generation: number) => Promise<T>): Promise<T> {
    const generation = this.session.credential()?.generation;
    if (generation === undefined || this.active() === generation) return cancelled;
    this.active.set(generation);
    try {
      return await work(generation);
    } catch (error) {
      if (this.session.currentGeneration() === generation) throw error;
      return cancelled;
    } finally {
      if (this.active() === generation) this.active.set(null);
    }
  }

  private async reconcile(generation: number, password = false): Promise<SessionUser | null> {
    if (this.session.credential()?.generation !== generation) return null;
    try {
      return await this.read(generation, password);
    } catch {
      return null;
    }
  }

  private async read(generation: number, password = false): Promise<SessionUser | null> {
    const response = await firstValueFrom(this.http.get<UserDto>(this.url, this.options(password)).pipe(timeout(10_000)));
    return this.acceptUser(response, generation);
  }

  private acceptUser(response: HttpResponse<UserDto>, generation: number): SessionUser | null {
    if (response.status !== 200) throw new Error('Estado HTTP inesperado.');
    const user = userFromDto(response.body!);
    return this.session.updateUser(generation, user) ? user : null;
  }

  private options(password = false) {
    const context = new HttpContext().set(PROTECTED_API, true);
    if (password) context.set(UNAUTHORIZED_NOTICE, 'passwordChangeUnconfirmed');
    return { context, observe: 'response' as const };
  }
}
