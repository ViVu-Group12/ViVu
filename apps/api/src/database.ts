import { Pool } from 'pg';
import type { PoolClient } from 'pg';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { resolveDbPoolMax } from './config.js';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './db/index.js';
export type DrizzleDb = NodePgDatabase<typeof schema>;
export type OrmTransaction = Parameters<Parameters<DrizzleDb['transaction']>[0]>[0];

@Injectable()
export class Database implements OnModuleDestroy {
  private readonly logger = new Logger(Database.name);
  readonly pool: Pool;
  readonly orm: DrizzleDb;
  constructor(@Optional() @Inject('DATABASE_POOL') pool?: Pool) {
    this.pool =
      pool ??
      new Pool({
        connectionString: process.env.DATABASE_URL,
        max: resolveDbPoolMax(process.env),
        connectionTimeoutMillis: 10_000,
        idleTimeoutMillis: 30_000,
      });
    if (!pool) {
      this.pool.on('error', (error: Error) => {
        this.logger.error(`Idle PostgreSQL client error: ${error.message}`);
      });
    }
    this.orm = drizzle(this.pool, { schema });
  }
  async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const value = await work(client);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
  async ormTransaction<T>(work: (tx: OrmTransaction) => Promise<T>): Promise<T> {
    return this.orm.transaction(work);
  }
  async onModuleDestroy() {
    await this.pool.end();
  }
}
