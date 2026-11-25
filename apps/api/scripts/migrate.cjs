const { Pool } = require('pg');
const { drizzle } = require('drizzle-orm/node-postgres');
const { migrate } = require('drizzle-orm/node-postgres/migrator');
const { readMigrationFiles } = require('drizzle-orm/migrator');
const { join } = require('path');
const { validateLegacySchema } = require('./legacy-schema.cjs');

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(join(__dirname, '../../../.env'));
  } catch {
    // Ignore missing .env file
  }
}

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const migrationsFolder = join(__dirname, '../drizzle');

  const client = await pool.connect();
  let locked = false;
  try {
    // Keep one connection and a session lock across adoption and Drizzle's transaction.
    await client.query('select pg_advisory_lock(18407, 18)');
    locked = true;
    const migrations = readMigrationFiles({ migrationsFolder });
    if (!migrations.length) throw new Error('No Drizzle migrations found');
    await client.query('BEGIN');
    try {
      await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');
      await client.query('CREATE SCHEMA IF NOT EXISTS "drizzle"');
      await client.query(
        'CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)',
      );
      const journal = await client.query('select id from drizzle.__drizzle_migrations limit 1');
      const legacy = await client.query(
        `select 1 from pg_tables where schemaname='public'
        and tablename=any($1::text[]) limit 1`,
        [['users', 'sessions', 'trips', 'trip_members', 'trip_days', 'activities']],
      );
      if (!journal.rowCount && legacy.rowCount) {
        await validateLegacySchema(client);
        const initial = migrations[0];
        await client.query(
          'insert into drizzle.__drizzle_migrations(hash,created_at) values($1,$2)',
          [initial.hash, initial.folderMillis],
        );
        console.log('Validated and baselined initial Drizzle migration for existing database');
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    await migrate(drizzle(client), { migrationsFolder });
    console.log('Drizzle migrations applied successfully');
  } finally {
    try {
      if (locked) await client.query('select pg_advisory_unlock(18407, 18)');
    } finally {
      client.release();
      await pool.end();
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
