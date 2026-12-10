import { parseAddMember, parseMemberRole } from './members.dto.js';
import { parseUuid } from '../common/http-input.js';

it('normalizes email with the shared rule and accepts only exact roles', () => {
  for (const role of ['ADMIN', 'MIEMBRO', 'OBSERVADOR']) {
    expect(parseAddMember({ email: '  ANA+Demo@Example.org  ', role })).toEqual(
      { email: 'ana+demo@example.org', role },
    );
    expect(parseMemberRole({ role })).toEqual({ role });
  }
  expect(() =>
    parseAddMember({ email: 'a..b@example.org', role: 'ADMIN' }),
  ).toThrow();
  expect(() =>
    parseAddMember({ email: 'a@example.org', role: 'admin' }),
  ).toThrow();
  expect(() =>
    parseAddMember({ email: 'a@example.org', role: 'ADMIN', userId: 'extra' }),
  ).toThrow();
  for (const body of [
    null,
    [],
    {},
    { role: null },
    { role: true },
    { role: 'ADMIN', email: 'a@example.org' },
  ]) {
    expect(() => parseMemberRole(body)).toThrow();
  }
});

it('normalizes UUIDs and identifies the invalid route parameter', () => {
  expect(parseUuid('ABCDEFAB-1234-2345-3456-ABCDEFABCDEF', 'userId')).toBe(
    'abcdefab-1234-2345-3456-abcdefabcdef',
  );
  expect(() => parseUuid('invalid', 'userId')).toThrow(
    expect.objectContaining({
      response: expect.objectContaining({
        code: 'VALIDATION_ERROR',
        field: 'userId',
      }),
    }),
  );
});
