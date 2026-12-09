import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { ApiError } from './auth-http.js';

export class RateLimitError extends ApiError {
  constructor(readonly retryAfter: number) {
    super(429, 'RATE_LIMITED', 'Demasiados intentos');
  }
}

const windowMs = 60_000;

@Injectable()
export class AuthRateLimiter {
  private readonly attempts = new Map<string, number[]>();
  private nextCleanup = 0;

  consume(
    operation: 'register' | 'login' | 'reauth',
    ip: string,
    identity?: string,
  ) {
    const now = Date.now();
    if (now >= this.nextCleanup) {
      for (const [key, times] of this.attempts) {
        if (times[times.length - 1] <= now - windowMs)
          this.attempts.delete(key);
      }
      this.nextCleanup = now + windowMs;
    }

    const groups: [string, number][] = [[operation + ':ip:' + ip, 10]];
    if (identity)
      groups.push([
        operation +
          ':id:' +
          createHash('sha256').update(identity).digest('hex'),
        5,
      ]);
    let retryAfter = 0;
    let capacityExceeded = false;
    for (const [key, max] of groups) {
      const previous = (this.attempts.get(key) ?? []).filter(
        (time) => time > now - windowMs,
      );
      if (previous.length >= max) {
        retryAfter = Math.max(
          retryAfter,
          Math.ceil((previous[0] + windowMs - now) / 1000),
        );
      } else if (this.attempts.has(key) || this.attempts.size < 20_000) {
        this.attempts.set(key, [...previous, now]);
      } else capacityExceeded = true;
    }
    if (retryAfter || capacityExceeded)
      throw new RateLimitError(retryAfter || 60);
  }
}
