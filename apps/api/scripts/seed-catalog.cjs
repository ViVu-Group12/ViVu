require('./environment.cjs');
const { Pool } = require('pg');
const { importRecords, deterministicUuid } = require('./discovery-source.cjs');
const { published, analyzed } = require('./collect-pois.cjs');
const places = [
  ...require('./catalog-places.json'),
  ...published().map((p) => {
    const providerId = p.id.startsWith('vivu:') ? p.id : 'goong:' + p.id;
    return {
      ...p,
      providerId,
      id: deterministicUuid(providerId),
      categories: [p.kind.toLowerCase(), 'vivu:trusted-poi'],
      indicativePrice: null,
      fetchedAt: p.checkedAt + 'T00:00:00+07:00',
    };
  }),
];

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('Configure DATABASE_URL before seeding.');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  try {
    const ids = new Map(places.filter((p) => p.key).map((p) => [p.key, p.providerId]));
    const menus = analyzed()
      .filter((p) => p.menuAllergy)
      .map((p) => ({
        key: p.key,
        providerId: ids.get(p.key) ?? null,
        sourceUrl: p.sourceUrl,
        checkedAt: p.checkedAt,
        menu: p.menu,
        profile: p.menuAllergy,
      }));
    await importRecords(pool, places, { syncTrusted: true, menus });
    console.log(`Seeded ${places.length} verified catalog records.`);
  } finally {
    await pool.end();
  }
}

main().catch(() => {
  console.error('Catalog seed failed. Check PostgreSQL and apply migrations first.');
  process.exitCode = 1;
});
