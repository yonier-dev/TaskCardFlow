import { validationError } from '../auth/auth-http.js';
import { parseName } from '../common/http-input.js';
import type { Label } from '../common/kanban-projection.js';

export type CreateLabelDto = Pick<Label, 'name' | 'color'>;
export type EditLabelDto = Partial<CreateLabelDto>;

function parseColor(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length !== 7 ||
    !/^#[0-9a-f]{6}$/i.test(value)
  )
    throw validationError('color');
  return value.toUpperCase();
}

function fields(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw validationError();
  const keys = Object.keys(input);
  if (!keys.length || keys.some((key) => key !== 'name' && key !== 'color'))
    throw validationError();
  return input as Record<string, unknown>;
}

export function parseCreateLabel(input: unknown): CreateLabelDto {
  const { name, color } = fields(input);
  return { name: parseName(name, 80), color: parseColor(color) };
}

export function parseEditLabel(input: unknown): EditLabelDto {
  const body = fields(input);
  const change: EditLabelDto = {};
  if (Object.hasOwn(body, 'name')) change.name = parseName(body.name, 80);
  if (Object.hasOwn(body, 'color')) change.color = parseColor(body.color);
  return change;
}
