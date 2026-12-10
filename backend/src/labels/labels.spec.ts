import { parseCreateLabel, parseEditLabel } from './labels.dto.js';

it('canonicalizes labels and preserves omissions in sparse patches', () => {
  expect(parseCreateLabel({ name: '   Proyecto  ', color: '#ab01cd' })).toEqual(
    { name: 'Proyecto', color: '#AB01CD' },
  );
  expect(parseEditLabel({ name: '  Nuevo ' })).toEqual({ name: 'Nuevo' });
  expect(parseEditLabel({ color: '#abcdef' })).toEqual({ color: '#ABCDEF' });
  expect(parseEditLabel({ name: '🟢'.repeat(40) }).name).toHaveLength(80);
});

it('rejects invalid names, colors, shape and incomplete creates', () => {
  for (const input of [
    {},
    { name: ' ' },
    { name: null },
    { name: '🟢'.repeat(41) },
    { name: '\0' },
    { name: '\ud800' },
    { color: 'ABCDEF' },
    { color: '#01234\n' },
    { color: null },
    { name: 'Valid', boardId: 'different' },
  ])
    expect(() => parseEditLabel(input)).toThrow();
  expect(() => parseCreateLabel({ name: 'Valid' })).toThrow();
  expect(() => parseCreateLabel({ color: '#123456' })).toThrow();
});
