import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { ApiError } from './auth-http.js';

const settings = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const format = 'scrypt$v1$32768$8$3';
const dummySalt = randomBytes(16);
const dummyHash = randomBytes(64);

@Injectable()
export class PasswordService {
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  async hash(password: string): Promise<string> {
    const salt = randomBytes(16);
    const derived = await this.derive(password, salt);
    return [format, salt.toString('hex'), derived.toString('hex')].join('$');
  }

  async verify(password: string, stored?: string): Promise<boolean> {
    const [algorithm, version, n, r, p, salt, hash, extra] =
      stored?.split('$') ?? [];
    const valid =
      [algorithm, version, n, r, p].join('$') === format &&
      /^[0-9a-f]{32}$/.test(salt ?? '') &&
      /^[0-9a-f]{128}$/.test(hash ?? '') &&
      extra === undefined;
    const actual = await this.derive(
      password,
      valid ? Buffer.from(salt, 'hex') : dummySalt,
    );
    const matches = timingSafeEqual(
      actual,
      valid ? Buffer.from(hash, 'hex') : dummyHash,
    );
    return valid && matches;
  }

  private async derive(password: string, salt: Buffer): Promise<Buffer> {
    if (this.active < 2) this.active++;
    else {
      if (this.waiting.length >= 32)
        throw new ApiError(
          503,
          'SERVICE_UNAVAILABLE',
          'Servicio temporalmente no disponible',
        );
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    try {
      return await new Promise<Buffer>((resolve, reject) =>
        scrypt(password, salt, 64, settings, (error, key) =>
          error ? reject(error) : resolve(key),
        ),
      );
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }
}
