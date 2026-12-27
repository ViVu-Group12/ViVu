import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import type { Pool } from 'pg';
import { ROOT } from './config.js';
const runner = createRequire(import.meta.url)(
  resolve(ROOT, 'apps/api/scripts/migration-runner.cjs'),
);
export async function migrate(pool: Pool, folder?: string): Promise<void> {
  await runner.migrate(pool, folder);
}
