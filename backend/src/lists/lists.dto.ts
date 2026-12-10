import { validationError } from '../auth/auth-http.js';
import { maxPgInteger, parseName120 } from '../common/http-input.js';

export { maxPgInteger } from '../common/http-input.js';
export interface CreateListDto {
  name: string;
  wipLimit: number | null;
}
export type EditListDto = Partial<CreateListDto>;

function fields(
  input: unknown,
  allowed: readonly string[],
): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw validationError();
  const keys = Object.keys(input);
  if (!keys.length || keys.some((key) => !allowed.includes(key)))
    throw validationError();
  return input as Record<string, unknown>;
}

function parseWipLimit(value: unknown): number | null {
  if (value === null) return null;
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= maxPgInteger
  )
    return value;
  throw validationError('wipLimit');
}

export function parseCreateList(input: unknown): CreateListDto {
  const body = fields(input, ['name', 'wipLimit']);
  return {
    name: parseName120(body.name),
    wipLimit: parseWipLimit(body.wipLimit),
  };
}

export function parseEditList(input: unknown): EditListDto {
  const body = fields(input, ['name', 'wipLimit']);
  const change: EditListDto = {};
  if (Object.hasOwn(body, 'name')) change.name = parseName120(body.name);
  if (Object.hasOwn(body, 'wipLimit'))
    change.wipLimit = parseWipLimit(body.wipLimit);
  return change;
}

export function parseListArchive(input: unknown): boolean {
  const { archived } = fields(input, ['archived']);
  if (typeof archived !== 'boolean') throw validationError('archived');
  return archived;
}
