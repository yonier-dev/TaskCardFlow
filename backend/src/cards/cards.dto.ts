import { validationError } from '../auth/auth-http.js';
import { parseUuid } from '../common/http-input.js';

export interface CreateCardDto {
  title: string;
  description: string | null;
}
export type EditCardDto = Partial<CreateCardDto>;

export interface MoveCardDto {
  sourceId: string;
  destinationId: string;
  beforeId: string | null;
}

const moveFields = new Set(['sourceId', 'destinationId', 'beforeId']);

function parseBodyUuid(value: unknown, field: string): string {
  if (typeof value !== 'string') throw validationError(field);
  return parseUuid(value, field);
}

function parseBodyNullableUuid(value: unknown, field: string): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw validationError(field);
  return parseUuid(value, field);
}

export function parseMoveCard(input: unknown): MoveCardDto {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw validationError();
  const keys = Object.keys(input);
  if (
    keys.length !== moveFields.size ||
    !keys.includes('sourceId') ||
    !keys.includes('destinationId') ||
    !keys.includes('beforeId')
  )
    throw validationError();
  const body = input as {
    sourceId: unknown;
    destinationId: unknown;
    beforeId: unknown;
  };
  return {
    sourceId: parseBodyUuid(body.sourceId, 'sourceId'),
    destinationId: parseBodyUuid(body.destinationId, 'destinationId'),
    beforeId: parseBodyNullableUuid(body.beforeId, 'beforeId'),
  };
}

function text(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    /[\uD800-\uDFFF]/u.test(value) ||
    value.includes('\0')
  ) {
    throw validationError(field);
  }
  return value.trim();
}

function parseTitle(value: unknown): string {
  const title = text(value, 'title');
  if (!title || title.length > 200) throw validationError('title');
  return title;
}

function parseDescription(value: unknown): string | null {
  return value === null ? null : text(value, 'description') || null;
}

function fields(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw validationError();
  const keys = Object.keys(input);
  if (
    !keys.length ||
    keys.some((key) => key !== 'title' && key !== 'description')
  )
    throw validationError();
  return input as Record<string, unknown>;
}

export function parseCreateCard(input: unknown): CreateCardDto {
  const body = fields(input);
  return {
    title: parseTitle(body.title),
    description: parseDescription(body.description),
  };
}

export function parseEditCard(input: unknown): EditCardDto {
  const body = fields(input);
  const change: EditCardDto = {};
  if (Object.hasOwn(body, 'title')) change.title = parseTitle(body.title);
  if (Object.hasOwn(body, 'description'))
    change.description = parseDescription(body.description);
  return change;
}
