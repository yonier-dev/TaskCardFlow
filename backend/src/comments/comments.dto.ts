import { validationError } from '../auth/auth-http.js';

export interface CreateCommentDto {
  content: string;
}

function fields(input: unknown, allowed: readonly string[]): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw validationError();
  }
  const keys = Object.keys(input);
  if (keys.length === 0 || keys.some((key) => !allowed.includes(key))) {
    throw validationError();
  }
  return input as Record<string, unknown>;
}

export function parseCreateComment(input: unknown): CreateCommentDto {
  const body = fields(input, ['content']);
  const value = body.content;
  if (
    typeof value !== 'string' ||
    /[\uD800-\uDFFF]/u.test(value) ||
    value.includes('\0')
  ) {
    throw validationError('content');
  }
  const content = value.trim();
  if (!content) throw validationError('content');
  return { content };
}
