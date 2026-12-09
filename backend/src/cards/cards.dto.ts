import { validationError } from '../auth/auth-http.js';

export interface CreateCardDto {
  title: string;
  description: string | null;
}
export type EditCardDto = Partial<CreateCardDto>;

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
