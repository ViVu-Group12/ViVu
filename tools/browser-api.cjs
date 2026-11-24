require('../apps/api/scripts/environment.cjs');
const { Pool } = require('pg');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { migrate } = require('../apps/api/scripts/migration-runner.cjs');
async function main() {
  if (new URL(process.env.DATABASE_URL).pathname !== '/vivu_rebuild_browser') throw new Error('Unsafe browser database');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  try { await migrate(pool); } finally { await pool.end(); }
  await import(pathToFileURL(resolve(__dirname, '../apps/api/dist/src/main.js')).href);
}
main().catch(error => { console.error('Browser API setup failed:', error.code || error.name); process.exitCode = 1; });
