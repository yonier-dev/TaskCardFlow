import { BoardList } from './board-list';
import { Card } from './card';

export function calculateBoardMetrics(lists: readonly BoardList[], cardsByList: ReadonlyMap<string, readonly Card[]>) {
  const rows = lists.filter((list) => !list.archived).map(({ id, name }) => ({
    id, name, count: cardsByList.get(id)?.filter((card) => !card.archived).length ?? 0,
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  const maximum = rows.reduce((max, row) => Math.max(max, row.count), 0);

  return { total, rows: rows.map((row) => ({ ...row, relative: maximum ? 100 * row.count / maximum : 0 })) };
}
