const { Pool } = require('pg');
const { readFile } = require('fs/promises');
const { join } = require('path');

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(join(__dirname, '../../../.env'));
  } catch {}
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(await readFile(join(__dirname, '../migrations/001_trip_crud.sql'), 'utf8'));
    console.log('Migration 001 applied');
  } finally { await pool.end(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
