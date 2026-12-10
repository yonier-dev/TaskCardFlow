import { ApiError, validationError } from '../auth/auth-http.js';
import type { Priority } from '../common/card-projection.js';
import { parseUuid } from '../common/http-input.js';

export interface SelectorsDto {
  assigneeIds: string[];
  labelIds: string[];
  dueDate: string | null;
  priority: Priority | null;
}

export function parseIfMatch(value: string | string[] | undefined): string {
  if (value === undefined)
    throw new ApiError(
      428,
      'PRECONDITION_REQUIRED',
      'Se requiere If-Match',
      'If-Match',
    );
  if (
    typeof value !== 'string' ||
    value.length !== 66 ||
    !/^"[0-9a-f]{64}"$/.test(value)
  )
    throw validationError('If-Match');
  return value.slice(1, -1);
}

function parseIds(input: unknown, field: string): string[] {
  if (!Array.isArray(input)) throw validationError(field);
  const ids = input.map((id: unknown) => {
    if (typeof id !== 'string') throw validationError(field);
    return parseUuid(id, field);
  });
  if (new Set(ids).size !== ids.length)
    throw new ApiError(
      400,
      'INVALID_RELATION',
      'La relación contiene identificadores repetidos',
      field,
    );
  return ids;
}

function parseDate(value: unknown): string | null {
  if (value === null) return null;
  if (
    typeof value !== 'string' ||
    value.length !== 10 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000')
  )
    throw validationError('dueDate');
  const date = new Date(value + 'T00:00:00.000Z');
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw validationError('dueDate');
  return value;
}

export function parseSelectors(input: unknown): SelectorsDto {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw validationError();
  const fields = ['assigneeIds', 'labelIds', 'dueDate', 'priority'];
  if (Object.keys(input).some((key) => !fields.includes(key)))
    throw validationError();
  const { assigneeIds, labelIds, dueDate, priority } = input as Record<
    string,
    unknown
  >;
  if (
    priority !== null &&
    priority !== 'Baja' &&
    priority !== 'Media' &&
    priority !== 'Alta'
  )
    throw validationError('priority');
  return {
    assigneeIds: parseIds(assigneeIds, 'assigneeIds'),
    labelIds: parseIds(labelIds, 'labelIds'),
    dueDate: parseDate(dueDate),
    priority,
  };
}
