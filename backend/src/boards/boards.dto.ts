import { validationError } from '../auth/auth-http.js';
import { parseUuid } from '../common/http-input.js';

export interface BoardNameDto {
  name: string;
}
export interface BoardArchiveDto {
  archived: boolean;
}

export function parseBoardId(value: string): string {
  return parseUuid(value, 'boardId');
}

function fieldValue(body: unknown, field: string): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw validationError();
  const keys = Object.keys(body);
  if (keys.some((key) => key !== field)) throw validationError();
  return (body as Record<string, unknown>)[field];
}

export function parseBoardName(body: unknown): BoardNameDto {
  const raw = fieldValue(body, 'name');
  if (
    typeof raw !== 'string' ||
    /[\uD800-\uDFFF]/u.test(raw) ||
    raw.includes('\0')
  )
    throw validationError('name');
  const name = raw.trim();
  if (!name || name.length > 120) throw validationError('name');
  return { name };
}

export function parseBoardArchive(body: unknown): BoardArchiveDto {
  const archived = fieldValue(body, 'archived');
  if (typeof archived !== 'boolean') throw validationError('archived');
  return { archived };
}
