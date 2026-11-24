const { Pool } = require('pg');
const { drizzle } = require('drizzle-orm/node-postgres');
const { migrate } = require('drizzle-orm/node-postgres/migrator');
const { readMigrationFiles } = require('drizzle-orm/migrator');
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
  const migrationsFolder = join(__dirname, '../drizzle');

  try {
    // Ensure pgcrypto extension is installed
    await pool.query('CREATE EXTENSION IF NOT EXISTS pgcrypto;');

    // Baseline existing databases where tables already exist prior to Drizzle migrations table
    const tableCheck = await pool.query(`SELECT to_regclass('public.trips') as trips_table;`);
    const drizzleCheck = await pool.query(
      `SELECT to_regclass('drizzle.__drizzle_migrations') as mig_table;`,
    );

    if (tableCheck.rows[0]?.trips_table && !drizzleCheck.rows[0]?.mig_table) {
      await pool.query(`CREATE SCHEMA IF NOT EXISTS "drizzle";`);
      await pool.query(
        `CREATE TABLE IF NOT EXISTS "drizzle"."__drizzle_migrations" (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint);`,
      );
      const migrations = readMigrationFiles({ migrationsFolder });
      if (migrations.length > 0) {
        const m = migrations[0];
        await pool.query(
          `INSERT INTO "drizzle"."__drizzle_migrations" ("hash", "created_at") VALUES ($1, $2);`,
          [m.hash, m.folderMillis],
        );
        console.log('Baselined initial Drizzle migration for existing database');
      }
    }

    const db = drizzle(pool);
    await migrate(db, { migrationsFolder });
    console.log('Drizzle migrations applied successfully');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
