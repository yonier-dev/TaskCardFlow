import { projectMetrics } from './metrics.dto.js';

it('keeps empty boards and zero-count lists with finite zero proportions', () => {
  expect(projectMetrics([])).toEqual({
    total: 0,
    rows: [],
    completed: null,
    inProgress: null,
  });
  const empty = { id: 'empty', name: 'Vacía', count: 0 };
  expect(projectMetrics([empty])).toEqual({
    total: 0,
    rows: [{ ...empty, relative: 0 }],
    completed: null,
    inProgress: null,
  });
});

it('preserves order, sums all counts and computes unrounded proportions against the maximum', () => {
  const counts = [
    { id: 'a', name: 'Terminadas', count: 2 },
    { id: 'b', name: 'Pendientes', count: 3 },
    { id: 'c', name: 'Sin tarjetas', count: 0 },
    { id: 'd', name: 'En curso', count: 3 },
  ];
  expect(projectMetrics(counts)).toEqual({
    total: 8,
    rows: [200 / 3, 100, 0, 100].map((relative, index) => ({
      ...counts[index],
      relative,
    })),
    completed: null,
    inProgress: null,
  });
});
