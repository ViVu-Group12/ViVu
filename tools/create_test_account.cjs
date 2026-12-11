require('../apps/api/scripts/environment.cjs');

const { randomBytes, randomUUID, scrypt } = require('node:crypto');
const { promisify } = require('node:util');
const { Pool } = require('pg');

const scryptAsync = promisify(scrypt);
const email = 'vivu.test@example.com';
const displayName = 'ViVu Local Test';

async function main() {
  const password = process.env.TEST_ACCOUNT_PASSWORD;
  if (!password) throw new Error('Set TEST_ACCOUNT_PASSWORD before running this script.');

  const passwordLength = [...password].length;
  if (
    passwordLength < 15 ||
    passwordLength > 128 ||
    !/\p{Lu}/u.test(password) ||
    !/\p{Nd}/u.test(password) ||
    !/[\p{P}\p{S}]/u.test(password)
  ) {
    throw new Error(
      'Use a 15–128 character password with an uppercase letter, a number, and a symbol.',
    );
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is missing from your root .env.');

  const dbUrl = new URL(connectionString);
  const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  if (
    dbUrl.protocol !== 'postgresql:' ||
    !localHosts.has(dbUrl.hostname) ||
    decodeURIComponent(dbUrl.pathname) !== '/vivu'
  ) {
    throw new Error('Safety check: this script only writes to local database "vivu".');
  }

  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 256 * 1024 * 1024,
  });
  const passwordHash =
    `scrypt$1$131072$8$1$${salt.toString('hex')}$${key.toString('hex')}`;

  const pool = new Pool({ connectionString });
  try {
    const result = await pool.query(
      `INSERT INTO users
         (id, email, display_name, password_hash, auth_method, email_verified_at, role)
       VALUES ($1, $2, $3, $4, 'password', now(), 'TRAVELER')
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [randomUUID(), email, displayName, passwordHash],
    );

    if (result.rowCount) {
      console.log(`Created local test account: ${email}`);
    } else {
      console.log(`Account already exists; no changes made: ${email}`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('Could not create local test account:', error.message);
  process.exitCode = 1;
});
