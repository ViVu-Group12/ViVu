import { Pool, PoolClient } from 'pg';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './db/index.js';

export type DrizzleDb = NodePgDatabase<typeof schema>;

@Injectable()
export class Database implements OnModuleDestroy {
  readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  readonly orm: DrizzleDb = drizzle(this.pool, { schema });

  async transaction<T>(work: (tx: any, client?: PoolClient) => Promise<T>): Promise<T> {
    return this.orm.transaction(async (tx) => {
      return work(tx);
    });
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}
