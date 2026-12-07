import { computed, Injectable, signal } from '@angular/core';
import { FormControl, Validators } from '@angular/forms';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

export interface ProfileInput {
  readonly name: string;
  readonly email: string;
  readonly photo: string | null;
}

export interface DemoUser extends ProfileInput {
  readonly id: string;
}

export type RegisteredUser = Pick<DemoUser, 'id' | 'name' | 'email'>;

interface DemoAccount {
  readonly user: DemoUser;
  readonly fingerprint: string;
}

type AuthResult = 'success' | 'duplicate' | 'invalid';

@Injectable({ providedIn: 'root' })
export class AuthMock {
  private readonly accounts = signal<ReadonlyMap<string, DemoAccount>>(new Map());
  private loginAttempt = 0;
  private readonly sessionId = signal<string | null>(null);
  readonly user = computed(() => this.activeAccount()?.user ?? null);

  async register({ email, name, password }: RegisterInput): Promise<AuthResult> {
    const key = this.normalizeEmail(email);
    const trimmedName = name.trim();
    if (!this.validIdentity(trimmedName, key) || !password) return 'invalid';

    const id = crypto.randomUUID();
    const fingerprint = await this.fingerprint(id, password);

    if (this.findByEmail(key)) return 'duplicate';

    this.save({ user: { id, name: trimmedName, email: key, photo: null }, fingerprint });
    return 'success';
  }

  async login({ email, password }: LoginInput, signal: AbortSignal): Promise<AuthResult> {
    const attempt = ++this.loginAttempt;
    const key = this.normalizeEmail(email);
    const account = this.findByEmail(key);
    if (!account) return 'invalid';

    const fingerprint = await this.fingerprint(account.user.id, password);
    const latest = this.accounts().get(account.user.id);
    if (signal.aborted || attempt !== this.loginAttempt || latest?.user.email !== key || latest.fingerprint !== fingerprint) {
      return 'invalid';
    }

    this.sessionId.set(account.user.id);
    return 'success';
  }

  updateProfile(input: ProfileInput): AuthResult {
    const account = this.activeAccount();
    const email = this.normalizeEmail(input.email);
    const name = input.name.trim();
    if (!account || !this.validIdentity(name, email)) return 'invalid';

    const existing = this.findByEmail(email);
    if (existing && existing.user.id !== account.user.id) return 'duplicate';

    this.save({ ...account, user: { id: account.user.id, name, email, photo: input.photo } });
    return 'success';
  }

  async changePassword(current: string, next: string, signal: AbortSignal): Promise<AuthResult> {
    const account = this.activeAccount();
    if (!account || !current || !next) return 'invalid';

    const currentFingerprint = await this.fingerprint(account.user.id, current);
    if (signal.aborted || account.fingerprint !== currentFingerprint) return 'invalid';

    const fingerprint = await this.fingerprint(account.user.id, next);
    const latest = this.activeAccount();
    if (signal.aborted || latest?.user.id !== account.user.id || latest.fingerprint !== currentFingerprint) {
      return 'invalid';
    }

    this.save({ ...latest, fingerprint });
    return 'success';
  }

  registeredUserByEmail(email: string): RegisteredUser | undefined {
    const user = this.findByEmail(this.normalizeEmail(email))?.user;
    return user && { id: user.id, name: user.name, email: user.email };
  }

  registeredUserById(id: string): RegisteredUser | undefined {
    const user = this.accounts().get(id)?.user;
    return user && { id: user.id, name: user.name, email: user.email };
  }

  signOut(): void {
    this.loginAttempt++;
    this.sessionId.set(null);
  }

  private activeAccount(): DemoAccount | undefined {
    const id = this.sessionId();
    return id ? this.accounts().get(id) : undefined;
  }

  private findByEmail(email: string): DemoAccount | undefined {
    return Array.from(this.accounts().values()).find((account) => account.user.email === email);
  }

  private validIdentity(name: string, email: string): boolean {
    return !!name && name.length <= 120 && !!email && email.length <= 254
      && Validators.email(new FormControl(email)) === null;
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private save(account: DemoAccount): void {
    this.accounts.update((accounts) => new Map(accounts).set(account.user.id, account));
  }

  private async fingerprint(userId: string, password: string): Promise<string> {
    // Huella de demostración. El ID estable permite cambiar el correo sin conocer la contraseña.
    const bytes = new TextEncoder().encode(JSON.stringify([userId, password]));
    const [digest] = await Promise.all([
      crypto.subtle.digest('SHA-256', bytes),
      new Promise<void>((resolve) => setTimeout(resolve, 600)),
    ]);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
}
