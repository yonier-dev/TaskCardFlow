import { validationError } from '../auth/auth-http.js';
import { parseName120, parseUuid } from '../common/http-input.js';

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
  return { name: parseName120(raw) };
}

export function parseBoardArchive(body: unknown): BoardArchiveDto {
  const archived = fieldValue(body, 'archived');
  if (typeof archived !== 'boolean') throw validationError('archived');
  return { archived };
}
