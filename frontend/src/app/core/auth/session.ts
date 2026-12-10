import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import type { SessionUser } from './auth.models';

export interface SessionCredential {
  readonly token: string;
  readonly generation: number;
}

interface ActiveSession extends SessionCredential {
  readonly user: SessionUser;
  readonly expiresAt: number;
}

export type SessionNotice = 'expired' | 'closing' | 'revoked' | 'revocationUnconfirmed';

@Injectable({ providedIn: 'root' })
export class Session {
  private readonly state = signal<ActiveSession | null>(null);
  private readonly feedback = signal<SessionNotice | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private attempt = 0;
  private generation = 0;
  readonly user = computed(() => this.state()?.user ?? null);
  readonly currentGeneration = computed(() => this.state()?.generation ?? null);
  readonly notice = this.feedback.asReadonly();

  constructor() {
    const window = inject(DOCUMENT).defaultView;
    const onFocus = () => this.checkExpiry();
    window?.addEventListener('focus', onFocus);
    inject(DestroyRef).onDestroy(() => {
      window?.removeEventListener('focus', onFocus);
      clearTimeout(this.timer);
    });
  }

  beginLogin(): number {
    this.feedback.set(null);
    return ++this.attempt;
  }

  establish(attempt: number, data: { token: string; expiresIn: number; user: SessionUser }): boolean {
    if (attempt !== this.attempt) return false;
    clearTimeout(this.timer);
    const generation = ++this.generation;
    const expiresAt = Date.now() + data.expiresIn * 1000;
    this.state.set({ token: data.token, user: data.user, expiresAt, generation });
    this.timer = setTimeout(() => this.checkExpiry(), data.expiresIn * 1000);
    return true;
  }

  credential(): SessionCredential | null {
    this.checkExpiry();
    const current = this.state();
    return current && { token: current.token, generation: current.generation };
  }

  invalidate(generation: number): void {
    if (this.state()?.generation === generation) this.clear('expired');
  }

  clear(notice: SessionNotice | null = null): number {
    clearTimeout(this.timer);
    this.attempt++;
    this.state.set(null);
    this.feedback.set(notice);
    return ++this.generation;
  }

  finishLogout(generation: number, confirmed: boolean): void {
    if (generation === this.generation && this.feedback() === 'closing') {
      this.feedback.set(confirmed ? 'revoked' : 'revocationUnconfirmed');
    }
  }

  private checkExpiry(): void {
    const current = this.state();
    if (current && Date.now() >= current.expiresAt) this.clear('expired');
  }
}
