import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import type {PoolClient} from 'pg';
import {AsyncLocalStorage} from 'node:async_hooks';
import {Database} from '../src/database.js';
import '../src/config.js';

export async function isolatedDatabase() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || new URL(url).pathname !== '/vivu_rebuild_test') throw new Error('Tests require an explicit vivu_rebuild_test database.');
  const schema = `account_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({ connectionString: url, max: 2, connectionTimeoutMillis: 5000 });
  await admin.query(`create schema "${schema}"`);
  const pool = new Pool({ connectionString: url, max: 8, connectionTimeoutMillis: 5000, options: `-c search_path=${schema},public` });
  return { pool, schema, async close() {
    await pool.end();
    if (!/^account_test_[a-f0-9]{32}$/.test(schema)) throw new Error('Unsafe test schema');
    await admin.query(`drop schema "${schema}" cascade`);
    await admin.end();
  } };
}

// Observe the calling asynchronous operation, never unrelated concurrent requests.
export class ObservedDatabase extends Database {
  private readonly context=new AsyncLocalStorage<boolean>();
  get insideTransaction() {return this.context.getStore()===true;}
  override transaction<T>(work:(client:PoolClient)=>Promise<T>):Promise<T> {
    return this.context.run(true,()=>super.transaction(work));
  }
}
