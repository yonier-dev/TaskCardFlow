import type { PoolClient } from 'pg';
import type { SessionService } from '../auth/session.service.js';
import type { DatabaseService } from '../database/database.service.js';
import { BoardTransactions } from './board-transactions.js';

const actor = { sub: 'user', sid: 'session', iat: 0, exp: 1 };
function fixture() {
  const query = vi
    .fn<(sql: string) => Promise<unknown>>()
    .mockResolvedValue({});
  const release = vi.fn();
  const connect = vi.fn().mockResolvedValue({ query, release });
  const database = {
    getPool: () => ({ connect }),
  } as unknown as DatabaseService;
  const sessions = { assertActive: vi.fn() } as unknown as SessionService;
  return {
    query,
    release,
    connect,
    service: new BoardTransactions(database, sessions),
  };
}

it('retries at most twice after successful rollback on transient SQL errors', async () => {
  const { service, connect, query, release } = fixture();
  const transient = Object.assign(new Error('retry'), {
    code: '40001',
    severity: 'ERROR',
  });
  const operation = vi
    .fn<(client: PoolClient) => Promise<string>>()
    .mockRejectedValueOnce(transient)
    .mockRejectedValueOnce(transient)
    .mockResolvedValueOnce('ok');
  await expect(service.write(actor, operation)).resolves.toBe('ok');
  expect(connect).toHaveBeenCalledTimes(3);
  expect(query.mock.calls.filter(([sql]) => sql === 'ROLLBACK')).toHaveLength(
    2,
  );
  expect(release).toHaveBeenCalledTimes(3);

  query.mockClear();
  operation.mockRejectedValue(transient);
  await expect(service.write(actor, operation)).rejects.toBe(transient);
  expect(query.mock.calls.filter(([sql]) => sql === 'ROLLBACK')).toHaveLength(
    3,
  );
});

it('does not replay a write whose COMMIT result is uncertain', async () => {
  const { service, connect, query, release } = fixture();
  const operation = vi.fn().mockResolvedValue('written');
  query.mockImplementation(async (sql) => {
    if (sql === 'COMMIT')
      throw Object.assign(new Error('connection lost'), { code: 'EPIPE' });
    return {};
  });
  await expect(service.write(actor, operation)).rejects.toMatchObject({
    status: 503,
  });
  expect(operation).toHaveBeenCalledOnce();
  expect(connect).toHaveBeenCalledOnce();
  expect(query).not.toHaveBeenCalledWith('ROLLBACK');
  expect(release).toHaveBeenCalledWith(expect.any(Error));
});

it('discards a client whose rollback fails and does not retry', async () => {
  const { service, connect, query, release } = fixture();
  query.mockImplementation(async (sql) => {
    if (sql === 'ROLLBACK') throw new Error('connection lost');
    return {};
  });
  const error = Object.assign(new Error('deadlock'), { code: '40P01' });
  await expect(
    service.write(actor, async () => {
      throw error;
    }),
  ).rejects.toBe(error);
  expect(connect).toHaveBeenCalledOnce();
  expect(release).toHaveBeenCalledWith(expect.any(Error));
});
