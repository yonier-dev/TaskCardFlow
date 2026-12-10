import { describe, expect, it } from 'vitest';
import { parseCreateComment } from './comments.dto.js';

describe('comments DTOs', () => {
  it('accepts canonical content and rejects invalid values', () => {
    expect(parseCreateComment({ content: '  Avance registrado  ' })).toEqual({
      content: 'Avance registrado',
    });
    for (const content of ['', '   ', 'a\0b', '\ud800', null, 1, false]) {
      expect(() => parseCreateComment({ content })).toThrow();
    }
    for (const invalid of [
      {},
      { content: 'Ok', authorId: 'x' },
      { content: 'Ok', extra: true },
      { authorId: 'x' },
      [],
      null,
      'texto',
    ]) {
      expect(() => parseCreateComment(invalid)).toThrow();
    }
  });
});
