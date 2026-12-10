import {
  maxPgInteger,
  parseCreateList,
  parseEditList,
  parseListArchive,
} from './lists.dto.js';

it('accepts nullable WIP and both integer endpoints with canonically trimmed names', () => {
  for (const wipLimit of [null, 1, maxPgInteger]) {
    expect(parseCreateList({ name: '  List  ', wipLimit })).toEqual({
      name: 'List',
      wipLimit,
    });
  }
  for (const wipLimit of [
    0,
    -1,
    1.5,
    '1',
    false,
    maxPgInteger + 1,
    undefined,
    Infinity,
  ]) {
    expect(() => parseCreateList({ name: 'List', wipLimit })).toThrow();
  }
  for (const name of [null, '', '   ', '💡'.repeat(61), 'a\0b', '\ud800']) {
    expect(() => parseCreateList({ name, wipLimit: null })).toThrow();
  }
});

it('distinguishes omitted WIP from null and rejects unknown or empty patches', () => {
  expect(parseEditList({ name: '  Edited ' })).toEqual({ name: 'Edited' });
  expect(parseEditList({ wipLimit: null })).toEqual({ wipLimit: null });
  expect(parseEditList({ name: 'Edited', wipLimit: 2 })).toEqual({
    name: 'Edited',
    wipLimit: 2,
  });
  for (const body of [
    {},
    [],
    null,
    { category: null },
    { position: 0 },
    { archived: true },
    { name: 'Ok', hidden: true },
  ]) {
    expect(() => parseEditList(body)).toThrow();
  }
  expect(parseListArchive({ archived: false })).toBe(false);
  expect(() => parseListArchive({ archived: 'false' })).toThrow();
});
