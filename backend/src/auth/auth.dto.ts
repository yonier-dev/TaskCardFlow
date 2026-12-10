import { validationError } from './auth-http.js';
import { parseEmail, parsePassword } from '../common/http-input.js';

export type { UserDto } from '../users/user.js';

export interface LoginDto {
  email: string;
  password: string;
}
export interface RegistrationDto extends LoginDto {
  name: string;
}

function requiredString(body: Record<string, unknown>, field: string): string {
  const value = body[field];
  if (
    typeof value !== 'string' ||
    /[\uD800-\uDFFF]/u.test(value) ||
    value.includes('\0')
  )
    throw validationError(field);
  return value;
}

export function credentials(
  input: unknown,
  registration: true,
): RegistrationDto;
export function credentials(input: unknown, registration: false): LoginDto;
export function credentials(
  input: unknown,
  registration: boolean,
): LoginDto | RegistrationDto {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw validationError();
  const body = input as Record<string, unknown>;
  const allowed = registration
    ? ['name', 'email', 'password']
    : ['email', 'password'];
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) throw validationError();
  }
  const email = parseEmail(body.email);
  const password = parsePassword(body.password, 'password', registration ? 8 : 1);
  if (!registration) return { email, password };

  const name = requiredString(body, 'name').trim();
  if (name.length < 1 || name.length > 120) throw validationError('name');
  return { name, email, password };
}
