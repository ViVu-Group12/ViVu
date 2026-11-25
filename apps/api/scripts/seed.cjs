const { Pool } = require('pg');
const { join } = require('path');

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(join(__dirname, '../../../.env'));
  } catch {
    // Ignore missing .env file
  }
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await pool.query(`insert into users(id,email) values ('11111111-1111-4111-8111-111111111111','traveler@vivu.local') on conflict do nothing;
      insert into sessions(user_id,token_hash,expires_at) values ('11111111-1111-4111-8111-111111111111',encode(digest('dev-traveler-token','sha256'),'hex'),now()+interval '30 days') on conflict(token_hash) do update set expires_at=excluded.expires_at,revoked_at=null;`);
    console.log('Seeded traveler@vivu.local; token: dev-traveler-token');
  } finally {
    await pool.end();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
