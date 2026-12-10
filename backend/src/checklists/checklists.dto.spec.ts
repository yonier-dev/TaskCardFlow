import { describe, expect, it } from 'vitest';
import {
  parseChecklistName,
  parseItemCompleted,
  parseItemDescription,
} from './checklists.dto.js';

describe('checklist DTOs', () => {
  it('accepts canonical checklist names and rejects invalid values', () => {
    expect(parseChecklistName({ name: '  Proyecto  ' })).toEqual({ name: 'Proyecto' });
    for (const name of ['', '   ', 'a'.repeat(121), 'a\0b', '\ud800', null, 1]) {
      expect(() => parseChecklistName({ name })).toThrow();
    }
    for (const invalid of [{}, { name: 'Ok', extra: true }, [], null, 'Proyecto']) {
      expect(() => parseChecklistName(invalid)).toThrow();
    }
  });

  it('accepts canonical item descriptions and rejects invalid values', () => {
    expect(parseItemDescription({ description: '  Definir alcance  ' })).toEqual({
      description: 'Definir alcance',
    });
    for (const description of ['', '   ', 'a\0b', '\ud800', null, 1, false]) {
      expect(() => parseItemDescription({ description })).toThrow();
    }
    for (const invalid of [
      {},
      { description: 'Ok', completed: false },
      { description: 'Ok', extra: true },
      [],
      null,
    ]) {
      expect(() => parseItemDescription(invalid)).toThrow();
    }
  });

  it('accepts only strict booleans for item state', () => {
    expect(parseItemCompleted({ completed: true })).toEqual({ completed: true });
    expect(parseItemCompleted({ completed: false })).toEqual({ completed: false });
    for (const completed of ['true', 'false', 1, 0, null, undefined]) {
      expect(() => parseItemCompleted({ completed })).toThrow();
    }
    for (const invalid of [{}, { completed: true, description: 'x' }, [], null]) {
      expect(() => parseItemCompleted(invalid)).toThrow();
    }
  });
});
