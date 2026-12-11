import type { SessionUser } from '../../core/auth/auth.models';

type ProfileFields = Pick<SessionUser, 'name' | 'email' | 'photo'>;
export type ProfilePatch = Partial<ProfileFields> & { currentPassword?: string };

export interface PasswordChange {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function profilePatch(original: ProfileFields, draft: ProfileFields, currentPassword: string): ProfilePatch {
  const name = draft.name.trim();
  const email = normalizeEmail(draft.email);
  return {
    ...(name !== original.name.trim() && { name }),
    ...(email !== normalizeEmail(original.email) && { email, currentPassword }),
    ...(draft.photo !== original.photo && { photo: draft.photo }),
  };
}

export function validPassword(value: string, minimum: number): boolean {
  const length = Array.from(value).length;
  return length >= minimum && length <= 128 && !/[\u0000\uD800-\uDFFF]/u.test(value);
}
