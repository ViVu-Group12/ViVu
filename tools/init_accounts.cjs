const { existsSync, writeFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { randomBytes } = require('node:crypto');
const target = resolve(__dirname, '../.env.rebuild');
if (existsSync(target)) {
  console.log('.env.rebuild exists and was preserved. Original .env is unchanged.');
} else {
  const base = 'postgresql://vivu:vivu@127.0.0.1:55432/';
  writeFileSync(target, [
    `DATABASE_URL=${base}vivu_rebuild`, `TEST_DATABASE_URL=${base}vivu_rebuild_test`, `BROWSER_DATABASE_URL=${base}vivu_rebuild_browser`,
    `AUTH_SECRET=${randomBytes(32).toString('hex')}`, 'APP_ORIGIN=http://127.0.0.1:5173', 'API_PORT=3000', 'MAIL_MODE=preview',
  ].join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  console.log('Created ignored .env.rebuild with a random secret and isolated database names. Original .env is unchanged.');
}
