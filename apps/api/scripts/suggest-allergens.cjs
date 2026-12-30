// Explicit opt-in. Send dish text only. Never send customers, locations or images.
const { root } = require('./environment.cjs');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { mkdirSync, writeFileSync } = require('node:fs');
const { analyze, allowed, validateSuggestions } = require('./menu-allergens.cjs');
const rows = require('./poi/records.json');
async function run() {
  const { suggestMenuAllergens } = await import(
    pathToFileURL(join(__dirname, '../dist/discovery/providers.js'))
  );
  const suggestions = process.argv.includes('--resume')
    ? require(join(root, '.local', 'allergen-suggestions.json'))
    : {};
  const tasks = [];
  for (const row of rows.filter((r) => r.kind === 'RESTAURANT')) {
    const { profile } = analyze(row);
    const dishes = row.menu.map(({ name, description }, dishIndex) => ({
      dishIndex,
      name,
      description,
      labels: profile.evidence.filter((e) => e.dishIndex === dishIndex).map((e) => e.allergen),
    }));
    for (let i = 0; i < dishes.length; i += 35)
      if (!suggestions[row.key]?.some((s) => s.dishIndex >= i && s.dishIndex < i + 35))
        tasks.push({ row, batch: dishes.slice(i, i + 35) });
  }
  mkdirSync(join(root, '.local'), { recursive: true });
  const output = join(root, '.local', 'allergen-suggestions.json');
  let count = 0;
  const total = tasks.length;
  async function worker() {
    while (tasks.length) {
      const { row, batch } = tasks.shift();
      let hits;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          hits = await suggestMenuAllergens(batch, [...allowed]);
          break;
        } catch {
          if (attempt) throw Error('Provider failed');
        }
      }
      if (!Array.isArray(hits)) throw Error('Invalid model response');
      const checked = validateSuggestions(row, hits).filter((hit) =>
        batch.some((d) => d.dishIndex === hit.dishIndex && !d.labels.includes(hit.allergen)),
      );
      (suggestions[row.key] ??= []).push(...checked);
      console.log(++count, 'of', total, 'batches,', checked.length, 'suggestions');
      writeFileSync(output, JSON.stringify(suggestions, null, 2) + '\n');
      if (process.argv.includes('--sample')) break;
    }
  }
  await Promise.all(Array.from({ length: process.argv.includes('--sample') ? 1 : 3 }, worker));
}
run().catch(() => {
  console.error(
    'Model analysis incomplete. No catalog data changed. Check the API build and provider configuration.',
  );
  process.exitCode = 1;
});
