import { createHash } from 'node:crypto';
import { authorizeBoard } from '../common/board-access.js';
import { listWip, selectorsVersion } from '../common/kanban-projection.js';
import {
  parseBoardArchive,
  parseBoardId,
  parseBoardName,
} from './boards.dto.js';

it('validates single-field DTOs and normalizes names and UUIDs', () => {
  expect(parseBoardId('ABCDEFAB-1234-2345-3456-ABCDEFABCDEF')).toBe(
    'abcdefab-1234-2345-3456-abcdefabcdef',
  );
  expect(() => parseBoardId('not-an-id')).toThrow();
  expect(parseBoardName({ name: '  🚀 Proyecto  ' })).toEqual({
    name: '🚀 Proyecto',
  });
  expect(() => parseBoardName({ name: '🚀'.repeat(61) })).toThrow();
  expect(() => parseBoardName({ name: '\ud800' })).toThrow();
  expect(() => parseBoardName({ name: 'a\0b' })).toThrow();
  expect(() =>
    parseBoardName({ name: 'Proyecto', actorId: 'another' }),
  ).toThrow();
  expect(parseBoardArchive({ archived: false })).toEqual({ archived: false });
  expect(() => parseBoardArchive({ archived: 'false' })).toThrow();
});

it('checks membership and role before archived state', () => {
  const board = {
    id_tablero: 'board',
    id_creador: 'creator',
    nombre: 'Test',
    fecha_creacion: new Date(),
    archivado: true,
  };
  const policy = { roles: ['ADMIN'] as const, activeOnly: true };
  expect(() => authorizeBoard(undefined, policy)).toThrow(
    expect.objectContaining({ status: 404 }),
  );
  expect(() => authorizeBoard({ board, role: 'OBSERVADOR' }, policy)).toThrow(
    expect.objectContaining({ status: 403 }),
  );
  expect(() => authorizeBoard({ board, role: 'ADMIN' }, policy)).toThrow(
    expect.objectContaining({ status: 409 }),
  );
  expect(
    authorizeBoard({ board, role: 'ADMIN' }, { ...policy, activeOnly: false })
      .role,
  ).toBe('ADMIN');
});

it('computes WIP for unlimited, empty, full and overfull lists', () => {
  expect(listWip({ id: 'list', wipLimit: null }, 10)).toEqual({
    listId: 'list',
    limit: null,
    activeCount: 10,
    available: null,
    full: false,
  });
  expect(listWip({ id: 'list', wipLimit: 2 }, 0)).toMatchObject({
    activeCount: 0,
    available: 2,
    full: false,
  });
  expect(listWip({ id: 'list', wipLimit: 2 }, 2)).toMatchObject({
    activeCount: 2,
    available: 0,
    full: true,
  });
  expect(listWip({ id: 'list', wipLimit: 2 }, 3)).toMatchObject({
    activeCount: 3,
    available: 0,
    full: true,
  });
});

it('hashes the canonical compact selectors array', () => {
  const expected = createHash('sha256')
    .update('["card",["a","b"],["c","d"],"2026-01-01","Alta"]')
    .digest('hex');
  expect(
    selectorsVersion('CARD', ['b', 'A', 'a'], ['d', 'c'], '2026-01-01', 'Alta'),
  ).toBe(expected);
  expect(
    selectorsVersion('CARD', ['a', 'b'], ['d', 'c'], null, 'Alta'),
  ).not.toBe(expected);
});
