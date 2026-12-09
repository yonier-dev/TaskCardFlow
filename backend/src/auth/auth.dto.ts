import { validationError } from './auth-http.js';

export interface LoginDto {
  email: string;
  password: string;
}
export interface RegistrationDto extends LoginDto {
  name: string;
}
export interface UserDto {
  id: string;
  name: string;
  email: string;
  photo: string | null;
}

// Matches Angular's Validators.email syntax.
const emailPattern =
  /^(?=.{1,254}$)(?=.{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i;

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
  const email = requiredString(body, 'email').trim().toLowerCase();
  if (!emailPattern.test(email)) throw validationError('email');
  const password = requiredString(body, 'password');
  const length = Array.from(password).length;
  if (length < (registration ? 8 : 1) || length > 128)
    throw validationError('password');
  if (!registration) return { email, password };

  const name = requiredString(body, 'name').trim();
  if (name.length < 1 || name.length > 120) throw validationError('name');
  return { name, email, password };
}
