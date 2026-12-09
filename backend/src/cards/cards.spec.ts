import { parseCreateCard, parseEditCard } from './cards.dto.js';

it('validates UTF-16 title length and normalizes nullable descriptions', () => {
  expect(
    parseCreateCard({
      title: '  ' + '🚀'.repeat(100) + ' ',
      description: '  ',
    }),
  ).toEqual({ title: '🚀'.repeat(100), description: null });
  expect(
    parseCreateCard({ title: ' Title ', description: '  A title  ' }),
  ).toEqual({ title: 'Title', description: 'A title' });
  for (const title of ['🚀'.repeat(101), '', '   ', 'a\0b', '\ud800', null]) {
    expect(() => parseCreateCard({ title, description: null })).toThrow();
  }
  expect(() => parseCreateCard({ title: 'Missing description' })).toThrow();
  expect(() => parseCreateCard({ title: 'Ok', description: 'a\0b' })).toThrow();
});

it('accepts sparse text patches and rejects selectors and unexpected fields', () => {
  expect(parseEditCard({ title: '  Renamed  ' })).toEqual({ title: 'Renamed' });
  expect(parseEditCard({ description: null })).toEqual({ description: null });
  expect(parseEditCard({ title: 'New', description: '  Some text ' })).toEqual({
    title: 'New',
    description: 'Some text',
  });
  for (const invalid of [
    {},
    [],
    null,
    { title: null },
    { description: 0 },
    { title: 'Ok', priority: 'Alta' },
    { assigneeIds: [] },
    { position: 2 },
  ]) {
    expect(() => parseEditCard(invalid)).toThrow();
  }
});
