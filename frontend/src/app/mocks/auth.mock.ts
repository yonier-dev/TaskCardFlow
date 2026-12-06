import { Injectable } from '@angular/core';

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

type AuthResult = 'success' | 'duplicate' | 'invalid';

@Injectable({ providedIn: 'root' })
export class AuthMock {
  private readonly accounts = new Map<string, { name: string; fingerprint: string }>();

  async register({ email, name, password }: RegisterInput): Promise<AuthResult> {
    const key = email.trim().toLowerCase();
    const fingerprint = await this.fingerprint(key, password);

    if (this.accounts.has(key)) return 'duplicate';

    this.accounts.set(key, { name, fingerprint });
    return 'success';
  }

  async login({ email, password }: LoginInput): Promise<AuthResult> {
    const key = email.trim().toLowerCase();
    const fingerprint = await this.fingerprint(key, password);
    return this.accounts.get(key)?.fingerprint === fingerprint ? 'success' : 'invalid';
  }

  private async fingerprint(email: string, password: string): Promise<string> {
    // Simula la espera de la API. La huella vive en memoria y solo sirve para la demostración.
    const bytes = new TextEncoder().encode(JSON.stringify([email, password]));
    const [digest] = await Promise.all([
      crypto.subtle.digest('SHA-256', bytes),
      new Promise<void>((resolve) => setTimeout(resolve, 600)),
    ]);
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
}
