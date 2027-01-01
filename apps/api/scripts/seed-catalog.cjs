require('./environment.cjs');
const { Pool } = require('pg');
const { importRecords } = require('./discovery-source.cjs');
const places = require('./catalog-places.json');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL before seeding.');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10_000,
  });
  try {
    await importRecords(pool, places);
    console.log(`Seeded ${places.length} manually verified catalog records.`);
  } finally {
    await pool.end();
  }
}

main().catch(() => {
  console.error('Catalog seed failed. Check PostgreSQL and apply migrations first.');
  process.exitCode = 1;
});
