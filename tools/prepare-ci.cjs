const { Pool } = require('pg');
async function main() {
  if (process.env.CI !== 'true' || !process.env.CI_ADMIN_DATABASE_URL) throw new Error('This helper is only for the explicit disposable CI database service.');
  const pool = new Pool({ connectionString: process.env.CI_ADMIN_DATABASE_URL, connectionTimeoutMillis: 5000 });
  try {
    for (const name of ['vivu_rebuild', 'vivu_rebuild_test', 'vivu_rebuild_browser']) {
      if (!(await pool.query('select 1 from pg_database where datname=$1', [name])).rowCount) await pool.query(`create database "${name}"`);
    }
  } finally { await pool.end(); }
}
main().catch(() => { console.error('Could not prepare isolated CI databases.'); process.exitCode = 1; });
