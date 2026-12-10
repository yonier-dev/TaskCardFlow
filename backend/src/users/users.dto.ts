import { validationError } from '../auth/auth-http.js';
import {
  parseEmail,
  parseName120,
  parsePassword,
} from '../common/http-input.js';
import { parsePhoto } from './photo.js';

export interface ProfilePatchDto {
  name?: string;
  email?: string;
  photo?: string | null;
  currentPassword?: string;
}

export interface PasswordChangeDto {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const profileFields = ['name', 'email', 'photo', 'currentPassword'] as const;
const passwordFields = [
  'currentPassword',
  'newPassword',
  'confirmPassword',
] as const;

function bodyObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw validationError();
  return body as Record<string, unknown>;
}

function rejectUnknown(
  body: Record<string, unknown>,
  allowed: readonly string[],
): void {
  if (Object.keys(body).some((key) => !allowed.includes(key)))
    throw validationError();
}

export async function parseProfilePatch(
  body: unknown,
): Promise<ProfilePatchDto> {
  const input = bodyObject(body);
  rejectUnknown(input, profileFields);
  if (!('name' in input || 'email' in input || 'photo' in input))
    throw validationError();

  const patch: ProfilePatchDto = {};
  if ('name' in input) patch.name = parseName120(input.name);
  if ('email' in input) patch.email = parseEmail(input.email);
  if ('currentPassword' in input)
    patch.currentPassword = parsePassword(
      input.currentPassword,
      'currentPassword',
      1,
    );
  if ('photo' in input) patch.photo = await parsePhoto(input.photo);
  return patch;
}

export function parsePasswordChange(body: unknown): PasswordChangeDto {
  const input = bodyObject(body);
  rejectUnknown(input, passwordFields);
  for (const field of passwordFields) {
    if (!(field in input)) throw validationError(field);
  }

  const currentPassword = parsePassword(
    input.currentPassword,
    'currentPassword',
    1,
  );
  const newPassword = parsePassword(input.newPassword, 'newPassword', 8);
  const confirmPassword = parsePassword(
    input.confirmPassword,
    'confirmPassword',
    8,
  );
  if (newPassword !== confirmPassword) throw validationError('confirmPassword');

  return { currentPassword, newPassword, confirmPassword };
}
