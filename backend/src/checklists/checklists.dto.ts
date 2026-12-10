import { validationError } from '../auth/auth-http.js';
import { parseName120 } from '../common/http-input.js';

export interface ChecklistNameDto {
  name: string;
}

export interface ItemDescriptionDto {
  description: string;
}

export interface ItemStateDto {
  completed: boolean;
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

function parseRequiredText(value: unknown, field: string): string {
  if (
    typeof value !== 'string' ||
    /[\uD800-\uDFFF]/u.test(value) ||
    value.includes('\0')
  ) {
    throw validationError(field);
  }
  const text = value.trim();
  if (!text) throw validationError(field);
  return text;
}

export function parseChecklistName(input: unknown): ChecklistNameDto {
  const body = fields(input, ['name']);
  return { name: parseName120(body.name) };
}

export function parseItemDescription(input: unknown): ItemDescriptionDto {
  const body = fields(input, ['description']);
  return { description: parseRequiredText(body.description, 'description') };
}

export function parseItemCompleted(input: unknown): ItemStateDto {
  const body = fields(input, ['completed']);
  if (typeof body.completed !== 'boolean') throw validationError('completed');
  return { completed: body.completed };
}
