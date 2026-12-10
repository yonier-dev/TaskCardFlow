import type { Request } from 'express';
import { validationError } from '../auth/auth-http.js';

// Matches Angular's Validators.email syntax.
const emailPattern =
  /^(?=.{1,254}$)(?=.{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function parseEmail(value: unknown): string {
  if (typeof value !== 'string') throw validationError('email');
  const email = value.trim().toLowerCase();
  if (!emailPattern.test(email)) throw validationError('email');
  return email;
}

export function parseUuid(value: string, field: string): string {
  if (!uuid.test(value)) throw validationError(field);
  return value.toLowerCase();
}

export function requireNoQuery(request: Request): void {
  if (Object.keys(request.query).length > 0) throw validationError();
}

export function requireNoBody(request: Request): void {
  if (
    request.headers['transfer-encoding'] ||
    Number(request.headers['content-length']) > 0
  ) {
    throw validationError();
  }
}

export const parseName120 = (raw: unknown) => parseName(raw, 120);

export function parseName(raw: unknown, maxLength: number): string {
  if (
    typeof raw !== 'string' ||
    /[\uD800-\uDFFF]/u.test(raw) ||
    raw.includes('\0')
  )
    throw validationError('name');
  const name = raw.trim();
  if (!name || name.length > maxLength) throw validationError('name');
  return name;
}

export function parsePassword(
  raw: unknown,
  field: string,
  minimum: number,
): string {
  if (
    typeof raw !== 'string' ||
    /[\uD800-\uDFFF]/u.test(raw) ||
    raw.includes('\0')
  )
    throw validationError(field);
  const length = Array.from(raw).length;
  if (length < minimum || length > 128) throw validationError(field);
  return raw;
}

export const maxPgInteger = 2_147_483_647;
