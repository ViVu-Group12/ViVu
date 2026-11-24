require('./environment.cjs');
const { Pool } = require('pg');
const { migrate } = require('./migration-runner.cjs');
async function main() {
  const name = new URL(process.env.DATABASE_URL).pathname;
  if (name !== '/vivu_rebuild' && process.env.ALLOW_AUTH_SCHEMA_UPGRADE !== 'true') {
    throw new Error(
      'Refusing implicit account upgrade: use the isolated vivu_rebuild database. Other database upgrades require an explicit reviewed opt-in.',
    );
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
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
    /^(Refusing implicit account upgrade|Normalized email collision|Applied migration was changed|Legacy schema|Migration history)/.test(
      error.message,
    )
      ? error.message
      : 'Migration failed. Check database configuration and migration preflight; no credentials are logged.';
  console.error(message);
  process.exitCode = 1;
});
