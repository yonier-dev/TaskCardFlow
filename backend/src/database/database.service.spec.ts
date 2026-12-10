import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DatabaseService } from './database.service.js';

it('removes adjacent and repeated URI SSL options and retains verified TLS', async () => {
  const caPath = fileURLToPath(
    new URL('../../certs/supabase-ca.crt', import.meta.url),
  );
  const service = new DatabaseService(
    new ConfigService({
      DATABASE_URL:
        'postgresql://fixture@127.0.0.1/fixture?ssl=0&sslmode=disable&sslrootcert=ignored&sslmode=allow&sslnegotiation=direct&application_name=fixture',
      DATABASE_CA_PATH: caPath,
    }),
  );
  try {
    const {
      connectionString,
      ssl,
      max,
      idleTimeoutMillis,
      connectionTimeoutMillis,
    } = service.getPool().options;
    expect([...new URL(connectionString!).searchParams]).toEqual([
      ['application_name', 'fixture'],
    ]);
    expect(ssl).toEqual({
      ca: readFileSync(caPath, 'utf8'),
      rejectUnauthorized: true,
    });
    expect({ max, idleTimeoutMillis, connectionTimeoutMillis }).toEqual({
      max: 3,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  } finally {
    await service.onModuleDestroy();
  }
});
