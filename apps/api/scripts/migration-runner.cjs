const { readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { createHash } = require('node:crypto');
const { drizzle } = require('drizzle-orm/node-postgres');
const { migrate: ormMigrate } = require('drizzle-orm/node-postgres/migrator');
const { readMigrationFiles } = require('drizzle-orm/migrator');
const { validateLegacySchema } = require('./legacy-schema.cjs');
const hashTransitions = require('./migration-hash-transitions.cjs');
const DEFAULT_FOLDER = resolve(__dirname, '../drizzle');
const legacyNames = ['001_trip_crud.sql', '002_accounts.sql', '003_email_first_signup.sql'];
const hash = (value) => createHash('sha256').update(value).digest('hex');
const checksums = (value) => {
  const lf = value.replace(/\r\n/g, '\n');
  return new Set([hash(lf), hash(lf.replace(/\n/g, '\r\n'))]);
};

async function migrate(pool, folder = DEFAULT_FOLDER) {
  const client = await pool.connect();
  let locked = false;
  try {
    await client.query('select pg_advisory_lock(18407,18)');
    locked = true;
    const migrations = readMigrationFiles({ migrationsFolder: folder });
    const journal = require('node:fs').readFileSync(resolve(folder, 'meta/_journal.json'), 'utf8');
    const entries = JSON.parse(journal).entries;
    const accepted = await Promise.all(
      entries.map(async (entry) =>
        checksums(await readFile(resolve(folder, entry.tag + '.sql'), 'utf8')),
      ),
    );
    const standard = resolve(folder) === DEFAULT_FOLDER;
    await client.query('BEGIN');
    try {
      const oldLedger =
        standard &&
        (await client.query("select to_regclass('public.schema_migrations') as name")).rows[0].name;
      const oldRows = oldLedger
        ? (await client.query('select name,checksum from schema_migrations order by name')).rows
        : [];
      for (let index = 0; index < oldRows.length; index++) {
        const row = oldRows[index];
        if (row.name !== legacyNames[index])
          throw new Error('Migration history is incomplete or unknown; owner review required.');
        const text = await readFile(resolve(__dirname, '../migrations', row.name), 'utf8');
        if (!checksums(text).has(row.checksum))
          throw new Error(`Applied migration was changed: ${row.name}`);
      }
      const nativeExists = (
        await client.query("select to_regclass('drizzle.__drizzle_migrations') as name")
      ).rows[0].name;
      const native = nativeExists
        ? (
            await client.query(
              'select id,hash,created_at from drizzle.__drizzle_migrations order by created_at,id',
            )
          ).rows
        : [];
      for (let index = 0; index < native.length; index++) {
        const row = native[index];
        if (!migrations[index] || Number(row.created_at) !== migrations[index].folderMillis)
          throw new Error('Migration history is incomplete or unknown; owner review required.');
        const transition =
          standard &&
          hashTransitions.find(
            (entry) =>
              entry.tag === entries[index].tag &&
              accepted[index].has(entry.to) &&
              entry.from.includes(row.hash),
          );
        if (!accepted[index].has(row.hash) && !transition)
          throw new Error(`Applied migration was changed: ${entries[index].tag}`);
        if (row.hash !== migrations[index].hash)
          await client.query('update drizzle.__drizzle_migrations set hash=$1 where id=$2', [
            migrations[index].hash,
            row.id,
          ]);
      }
      const core =
        standard &&
        (
          await client.query(
            "select 1 from pg_tables where schemaname='public' and tablename=any($1::text[]) limit 1",
            [['users', 'sessions', 'trips', 'trip_members', 'trip_days', 'activities']],
          )
        ).rowCount;
      let adopted = oldRows.length;
      if (core && native.length <= 1) {
        await validateLegacySchema(client);
        if (!native.length && !oldRows.length) {
          const account = (
            await client.query(
              "select 1 from information_schema.columns where table_schema='public' and table_name='users' and column_name='auth_method'",
            )
          ).rowCount;
          if (account)
            throw new Error(
              'Migration history is missing for existing accounts; owner review required.',
            );
          adopted = 1;
        }
      }
      if (core && Math.max(native.length, adopted) < 2) {
        if (
          (
            await client.query(
              'select 1 from users group by lower(btrim(email)) having count(*)>1 limit 1',
            )
          ).rowCount
        )
          throw new Error('Normalized email collision requires owner review before upgrade');
      }
      if (adopted > native.length) {
        if (!core)
          throw new Error('Migration history exists without its schema; owner review required.');
        await client.query('create schema if not exists drizzle');
        await client.query(
          'create table if not exists drizzle.__drizzle_migrations(id serial primary key,hash text not null,created_at bigint)',
        );
        for (let index = native.length; index < adopted; index++)
          await client.query(
            'insert into drizzle.__drizzle_migrations(hash,created_at) values($1,$2)',
            [migrations[index].hash, migrations[index].folderMillis],
          );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    // Standard Drizzle journal and native migration engine own all new execution.
    await ormMigrate(drizzle(client), { migrationsFolder: folder });
  } finally {
    try {
      if (locked) await client.query('select pg_advisory_unlock(18407,18)');
    } finally {
      client.release();
    }
  }
}
module.exports = { migrate };
