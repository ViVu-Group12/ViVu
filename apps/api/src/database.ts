import { Pool } from 'pg';
import type { PoolClient } from 'pg';
import { Inject, Injectable, Optional } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import './config.js';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './db/index.js';
export type DrizzleDb = NodePgDatabase<typeof schema>;
export type OrmTransaction = Parameters<Parameters<DrizzleDb['transaction']>[0]>[0];

@Injectable()
export class Database implements OnModuleDestroy {
  readonly pool: Pool;
  readonly orm: DrizzleDb;
  constructor(@Optional() @Inject('DATABASE_POOL') pool?: Pool) {
    this.pool =
      pool ??
      new Pool({
        connectionString: process.env.DATABASE_URL,
        max: 8,
        connectionTimeoutMillis: 5000,
      });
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
