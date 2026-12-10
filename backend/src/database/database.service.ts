import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(private readonly configService: ConfigService) {
    const connectionString =
      this.configService.get<string>('DATABASE_URL');

    if (!connectionString) {
      throw new Error('DATABASE_URL no está configurada');
    }

    const url = new URL(connectionString);

    // Evita que los parámetros de la URI sobrescriban TLS.
    const originalParameters = new URLSearchParams(url.search);
    for (const key of originalParameters.keys()) {
      if (key.startsWith('ssl')) {
        url.searchParams.delete(key);
      }
    }

    const caPath = resolve(
      this.configService.get<string>('DATABASE_CA_PATH') ??
        'certs/supabase-ca.crt',
    );

    this.pool = new Pool({
      connectionString: url.toString(),
      ssl: {
        ca: readFileSync(caPath, 'utf8'),
        rejectUnauthorized: true,
      },
      max: 3,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    this.pool.on('error', (error) => {
      this.logger.error(
        `Error en el pool PostgreSQL: ${error.name}`,
      );
    });
  }

  async onModuleInit(): Promise<void> {
    await this.pool.query('SELECT 1');
    this.logger.log('Conexión segura a PostgreSQL establecida');
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
    this.logger.log('Pool PostgreSQL cerrado correctamente');
  }

  getPool(): Pool {
    return this.pool;
  }
}
