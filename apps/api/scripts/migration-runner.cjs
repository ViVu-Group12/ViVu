const { readdir, readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { createHash } = require('node:crypto');

async function migrate(pool, folder = resolve(__dirname, '../migrations')) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock(84921602)');
    await client.query('create table if not exists schema_migrations(name text primary key,checksum text not null,applied_at timestamptz not null default now())');
    for (const name of (await readdir(folder)).filter(name => /^\d+_.*\.sql$/.test(name)).sort()) {
      const sql = (await readFile(resolve(folder, name), 'utf8')).replace(/\r\n/g, '\n');
      const hash = value => createHash('sha256').update(value).digest('hex');
      const checksum = hash(sql);
      const applied = await client.query('select checksum from schema_migrations where name=$1', [name]);
      if (applied.rowCount) {
        if (applied.rows[0].checksum !== checksum) {
          if (applied.rows[0].checksum !== hash(sql.replace(/\n/g, '\r\n'))) throw new Error(`Applied migration was changed: ${name}`);
          await client.query('update schema_migrations set checksum=$2 where name=$1', [name, checksum]);
        }
        continue;
      }
      await client.query(sql);
      await client.query('insert into schema_migrations(name,checksum) values($1,$2)', [name, checksum]);
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback'); throw error;
  } finally { client.release(); }
}
module.exports = { migrate };
