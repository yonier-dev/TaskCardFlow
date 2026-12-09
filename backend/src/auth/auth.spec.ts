import { randomBytes } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';
import { credentials } from './auth.dto.js';
import { AuthRateLimiter } from './rate-limiter.js';

it('uses versioned independent salts and rejects invalid credentials and fixtures', async () => {
  const passwords = new PasswordService();
  const secret = 'demo-🔑-scrypt';
  const first = await passwords.hash(secret);
  const second = await passwords.hash(secret);
  expect(first).toMatch(
    /^scrypt\$v1\$32768\$8\$3\$[a-f0-9]{32}\$[a-f0-9]{128}$/,
  );
  expect(first).not.toBe(second);
  expect(await passwords.verify(secret, first)).toBe(true);
  expect(await passwords.verify('wrong', first)).toBe(false);
  expect(await passwords.verify(secret, 'fixture')).toBe(false);
  expect(await passwords.verify(secret)).toBe(false);
});

it('counts Unicode code points without normalizing passwords', () => {
  const base = { email: '  TEST@example.org ', name: ' Prueba ' };
  const password = ' 🔑🔑🔑🔑🔑🔑 ';
  expect(credentials({ ...base, password }, true)).toEqual({
    email: 'test@example.org',
    name: 'Prueba',
    password,
  });
  expect(() => credentials({ ...base, password: '\ud800' }, true)).toThrow();
  expect(() =>
    credentials({ ...base, password: 'a'.repeat(129) }, true),
  ).toThrow();
});

it('requires a canonical JWT secret with sufficient bytes', () => {
  expect(
    () => new TokenService(new ConfigService({ JWT_SECRET: 'fake' })),
  ).toThrow();
  expect(
    () =>
      new TokenService(
        new ConfigService({
          JWT_SECRET: Buffer.alloc(32).toString('base64url'),
        }),
      ),
  ).toThrow();
  expect(
    () =>
      new TokenService(
        new ConfigService({
          JWT_SECRET: randomBytes(32).toString('base64url'),
        }),
      ),
  ).not.toThrow();
});

it('limits both dimensions independently and expires attempts', () => {
  vi.useFakeTimers();
  try {
    const limiter = new AuthRateLimiter();
    for (let index = 0; index < 5; index++)
      limiter.consume('login', 'ip' + index, 'absent@example.org');
    expect(() =>
      limiter.consume('login', 'another', 'absent@example.org'),
    ).toThrow(expect.objectContaining({ retryAfter: 60 }));
    for (let index = 0; index < 10; index++) limiter.consume('register', 'ip0');
    expect(() => limiter.consume('register', 'ip0')).toThrow(
      expect.objectContaining({ retryAfter: 60 }),
    );
    vi.advanceTimersByTime(60_000);
    expect(() =>
      limiter.consume('login', 'another', 'absent@example.org'),
    ).not.toThrow();
    expect(() => limiter.consume('register', 'ip0')).not.toThrow();
  } finally {
    vi.useRealTimers();
  }
});
