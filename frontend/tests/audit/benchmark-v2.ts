import assert from 'node:assert/strict';
import { calculateBoardMetrics } from '../../src/app/models/board-metrics';
import { filterCards, emptyCriteria } from '../../src/app/features/kanban/card-search';
import type { BoardList } from '../../src/app/models/board-list';
import type { Card } from '../../src/app/models/card';

const list: BoardList = { id: 'l', boardId: 'bench', position: 0, name: 'Personalizada', archived: false, wipLimit: null };
for (const size of [100, 500, 1000, 5000]) {
  const cards: Card[] = Array.from({ length: size }, (_, i) => ({
    id: String(i), listId: list.id, position: i, title: 'Auditar tarjeta ' + i, description: null,
    archived: false, assigneeIds: [], labelIds: [], priority: null, dueAt: null, createdAt: '', updatedAt: '',
  }));
  const data = new Map([[list.id, cards]]);
  const criteria = { ...emptyCriteria(), query: 'AUDITAR tarjeta' };
  const cases = [
    { name: 'métricas', run: () => calculateBoardMetrics([list], data).total },
    { name: 'filtro', run: () => filterCards(cards, criteria, '2030-01-01').length },
  ];
  for (const { name, run } of cases) {
    assert.equal(run(), size);
    for (let n = 0; n < 150; n++) run();
    const values = Array.from({ length: 7 }, () => {
      const start = performance.now();
      for (let n = 0; n < 250; n++) run();
      return (performance.now() - start) / 250;
    }).sort((a, b) => a - b);
    console.log(size, name, values[3].toFixed(4), values[0].toFixed(4), values[6].toFixed(4));
  }
}
