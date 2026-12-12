import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import type { PoolClient } from 'pg';
import { DATABASE_CONFIG } from './database.config';
import type { DatabaseEnvironment } from './database.config';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool | undefined;
  private closing = false;

  constructor(
    @Inject(DATABASE_CONFIG) config: DatabaseEnvironment | undefined,
  ) {
    if (!config) return;

    this.pool = new Pool({
      host: config.host,
      port: config.port,
      database: config.name,
      user: config.user,
      password: config.password,
      application_name: 'goplan-api',
      max: 5,
      connectionTimeoutMillis: 1500,
      idleTimeoutMillis: 10000,
      statement_timeout: 1000,
      query_timeout: 1500,
      keepAlive: true,
    });

    // pg discards failed idle clients; a later query can open a fresh connection.
    this.pool.on('error', () => {
      this.logger.warn('Se perdió una conexión inactiva con la base de datos.');
    });
  }

  async isReady(): Promise<boolean> {
    if (!this.pool || this.closing) return false;

    try {
      const result = await this.pool.query<{ version: string }>(
        'SELECT PostGIS_Version() AS version',
      );
      return (
        result.rows.length === 1 &&
        typeof result.rows[0].version === 'string' &&
        result.rows[0].version.length > 0
      );
    } catch {
      // The HTTP response must never expose database errors or credentials.
      return false;
    }
  }

  async transaction<T>(
    operation: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    if (!this.pool || this.closing)
      throw new Error('Base de datos no disponible.');
    const client = await this.pool.connect();
    let discard = false;
    try {
      await client.query('BEGIN');
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        discard = true;
      }
      throw error;
    } finally {
      client.release(discard);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    await this.pool?.end();
  }
}
