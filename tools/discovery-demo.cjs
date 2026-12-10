const { readFileSync } = require('node:fs');
const { parseEnv } = require('node:util');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

async function main() {
  const [mode, input] = process.argv.slice(2);
  const database = process.env.DATABASE_URL;
  if (!database || !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(database).hostname)) {
    throw new Error('Set DATABASE_URL to a local demo database.');
  }

  if (mode === 'import' && input) {
    const { Pool } = require('pg');
    const { importRecords } = require('../apps/api/scripts/discovery-source.cjs');
    const snapshot = JSON.parse(readFileSync(input, 'utf8'));
    if (snapshot.version !== 1 || snapshot.provider !== 'Geoapify' || !Array.isArray(snapshot.records)) {
      throw new Error('Expected the issue #33 Geoapify catalog snapshot.');
    }
    const pool = new Pool({ connectionString: database });
    try {
      await importRecords(pool, snapshot.records);
      console.log(`Imported ${snapshot.records.length} source-backed catalog records.`);
    } finally {
      await pool.end();
    }
    return;
  }

  if (mode !== 'start' || !input) {
    throw new Error('Use start <local-env-file> or import <Geoapify-snapshot-file>.');
  }

  const local = parseEnv(readFileSync(input, 'utf8'));
  if (!local.VITE_GOONG_MAPTILES_KEY || !local.GOONG_API_KEY) {
    throw new Error('The supplied environment file needs both Goong keys.');
  }
  const apiEnv = {
    ...process.env,
    API_PORT: '3012',
    APP_ORIGIN: 'http://127.0.0.1:5185',
    AUTH_SECRET: local.AUTH_SECRET || randomBytes(32).toString('hex'),
    MAIL_MODE: 'gmail',
    GOONG_API_KEY: local.GOONG_API_KEY,
  };
  for (const key of ['GMAIL', 'GMAIL_PASSWORD', 'SMTP_USER', 'SMTP_APP_PASSWORD', 'SMTP_CLIENT_ID', 'SMTP_CLIENT_SECRET', 'SMTP_REFRESH_TOKEN']) {
    if (local[key]) apiEnv[key] = local[key];
  }
  const api = spawn(process.execPath, ['dist/main.js'], {
    cwd: path.join(root, 'apps/api'),
    env: apiEnv,
    stdio: 'inherit',
  });
  const web = spawn(process.execPath, ['../../node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5185', '--strictPort'], {
    cwd: path.join(root, 'apps/web'),
    env: {
      ...process.env,
      VITE_GOONG_MAPTILES_KEY: local.VITE_GOONG_MAPTILES_KEY,
      API_PROXY_TARGET: 'http://127.0.0.1:3012',
    },
    stdio: 'inherit',
  });
  for (const [processHandle, sibling] of [[api, web], [web, api]]) {
    processHandle.once('exit', (code) => {
      sibling.kill();
      if (code) process.exitCode = code;
    });
    processHandle.once('error', () => {
      sibling.kill();
      process.exitCode = 1;
    });
  }
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      api.kill();
      web.kill();
    });
  }
}

main().catch((error) => {
  console.error(
    error.message.startsWith('Set DATABASE_URL') ||
      error.message.startsWith('Use start') ||
      error.message.startsWith('The supplied environment') ||
      error.message.startsWith('Expected the issue')
      ? error.message
      : 'Could not run the demo. Check the local database, input file, and build.',
  );
  process.exitCode = 1;
});
