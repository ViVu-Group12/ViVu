require('./environment.cjs');
const { Pool } = require('pg');
const { migrate } = require('./migration-runner.cjs');
async function main() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 10_000,
  });
  try {
    await migrate(pool);
    console.log('Incremental migrations applied; replay is safe.');
  } finally {
    await pool.end();
  }
}
main().catch((error) => {
  const message =
    typeof error.message === 'string' &&
    /^(Normalized email collision|Applied migration was changed|Legacy schema|Migration history)/.test(
      error.message,
    )
      ? error.message
      : 'Migration failed. Check database configuration and migration preflight; no credentials are logged.';
  console.error(message);
  process.exitCode = 1;
});
