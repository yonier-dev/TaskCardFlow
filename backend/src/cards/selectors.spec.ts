import { parseIfMatch, parseSelectors } from './selectors.dto.js';

const id = 'aaaaaaaa-0000-4000-8000-000000000001';
const empty = { assigneeIds: [], labelIds: [], dueDate: null, priority: null };
const revision = 'a'.repeat(64);

it('parses a single strong selector revision and distinguishes missing from malformed', () => {
  expect(parseIfMatch('"' + revision + '"')).toBe(revision);
  expect(() => parseIfMatch(undefined)).toThrow(/requiere If-Match/);
  for (const value of [
    '*',
    revision,
    'W/"' + revision + '"',
    '"' + revision.toUpperCase() + '"',
    ['"' + revision + '"'],
  ])
    expect(() => parseIfMatch(value)).toThrow(/Solicitud no válida/);
});

it('normalizes membership IDs and preserves calendar dates independently of time zone', () => {
  expect(
    parseSelectors({
      ...empty,
      assigneeIds: [id.toUpperCase()],
      dueDate: '0004-02-29',
      priority: 'Alta',
    }),
  ).toEqual({
    ...empty,
    assigneeIds: [id],
    dueDate: '0004-02-29',
    priority: 'Alta',
  });
  expect(parseSelectors(empty)).toEqual(empty);
});

it('rejects invalid calendar dates, priorities, IDs, duplicate canonical IDs and incomplete bodies', () => {
  for (const dueDate of [
    '0000-01-01',
    '2026-02-29',
    '2026-04-31',
    '2026-2-01',
    '2026-01-01T00:00:00.000Z',
  ])
    expect(() => parseSelectors({ ...empty, dueDate })).toThrow();
  for (const input of [
    { ...empty, priority: 'ALTA' },
    { ...empty, assigneeIds: [id, id.toUpperCase()] },
    { ...empty, labelIds: [id, id] },
    { ...empty, labelIds: [123] },
    { ...empty, labelIds: null },
    { ...empty, title: 'other' },
    { assigneeIds: [], labelIds: [], priority: null },
  ])
    expect(() => parseSelectors(input)).toThrow();
});
