import { validationError } from '../auth/auth-http.js';
import type { BoardRole } from '../common/board-access.js';
import { parseEmail } from '../common/http-input.js';

export interface Member {
  id: string;
  boardId: string;
  userId: string;
  role: BoardRole;
  name: string;
  email: string;
  isCreator: boolean;
}
export interface MemberRoleDto {
  role: BoardRole;
}
export interface AddMemberDto extends MemberRoleDto {
  email: string;
}

function objectFields(
  input: unknown,
  allowed: readonly string[],
): Record<string, unknown> {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !allowed.includes(key))
  )
    throw validationError();
  return input as Record<string, unknown>;
}

function parseRole(value: unknown): BoardRole {
  if (value === 'ADMIN' || value === 'MIEMBRO' || value === 'OBSERVADOR')
    return value;
  throw validationError('role');
}

export function parseAddMember(input: unknown): AddMemberDto {
  const body = objectFields(input, ['email', 'role']);
  return { email: parseEmail(body.email), role: parseRole(body.role) };
}

export function parseMemberRole(input: unknown): MemberRoleDto {
  const body = objectFields(input, ['role']);
  return { role: parseRole(body.role) };
}
