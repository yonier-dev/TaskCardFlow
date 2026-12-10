import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { unauthenticated } from './auth-http.js';

export const sessionSeconds = 3600;
const issuer = 'taskcardflow';
const audience = 'taskcardflow-api';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export interface AuthContext {
  sub: string;
  sid: string;
  iat: number;
  exp: number;
}

function encode(value: object) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function decode(part: string) {
  const bytes = Buffer.from(part, 'base64url');
  if (bytes.toString('base64url') !== part) throw unauthenticated();
  return bytes;
}

@Injectable()
export class TokenService {
  private readonly key: Buffer;

  constructor(@Inject(ConfigService) config: ConfigService) {
    const secret = config.get<string>('JWT_SECRET') ?? '';
    const key = decodeSecret(secret);
    if (!key)
      throw new Error(
        'JWT_SECRET requiere al menos 32 bytes aleatorios en base64url canónico',
      );
    this.key = key;
  }

  sign(context: AuthContext): string {
    const signed =
      encode({ alg: 'HS256', typ: 'JWT' }) +
      '.' +
      encode({ iss: issuer, aud: audience, ...context });
    return signed + '.' + this.mac(signed).toString('base64url');
  }

  fromAuthorization(header?: string): AuthContext {
    const match =
      /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(
        header ?? '',
      );
    if (!match || match[1].length > 2048) throw unauthenticated();
    const [head, body, signature] = match[1].split('.');
    try {
      const expected = this.mac(head + '.' + body);
      const actual = decode(signature);
      if (
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected)
      )
        throw unauthenticated();

      const metadata = JSON.parse(decode(head).toString()) as {
        alg?: unknown;
        crit?: unknown;
        b64?: unknown;
      };
      const claims = JSON.parse(decode(body).toString()) as AuthContext & {
        iss: string;
        aud: string;
      };
      const now = Math.floor(Date.now() / 1000);
      if (
        metadata.alg !== 'HS256' ||
        metadata.crit !== undefined ||
        metadata.b64 !== undefined ||
        claims.iss !== issuer ||
        claims.aud !== audience ||
        typeof claims.sub !== 'string' ||
        !uuid.test(claims.sub) ||
        typeof claims.sid !== 'string' ||
        !uuid.test(claims.sid) ||
        !Number.isSafeInteger(claims.iat) ||
        !Number.isSafeInteger(claims.exp) ||
        claims.iat > now ||
        claims.exp <= now ||
        claims.exp - claims.iat !== sessionSeconds
      )
        throw unauthenticated();
      return {
        sub: claims.sub.toLowerCase(),
        sid: claims.sid.toLowerCase(),
        iat: claims.iat,
        exp: claims.exp,
      };
    } catch {
      throw unauthenticated();
    }
  }

  private mac(input: string) {
    return createHmac('sha256', this.key).update(input).digest();
  }
}

function decodeSecret(secret: string): Buffer | undefined {
  const key = Buffer.from(secret, 'base64url');
  if (
    key.length >= 32 &&
    key.toString('base64url') === secret &&
    new Set(key).size >= 16
  )
    return key;
}
