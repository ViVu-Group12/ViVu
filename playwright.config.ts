import { defineConfig } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const local = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
const database = process.env.BROWSER_DATABASE_URL || local.BROWSER_DATABASE_URL;
if (
  !database ||
  !['localhost', '127.0.0.1', '[::1]'].includes(new URL(database).hostname) ||
  !new URL(database).pathname.endsWith('_browser')
)
  throw new Error('Browser tests require an explicit local database ending in _browser.');
export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:5174',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node tools/browser-api.cjs',
      url: 'http://127.0.0.1:3001/api/v1/auth/options',
      reuseExistingServer: false,
      env: {
        DATABASE_URL: database,
        API_PORT: '3001',
        APP_ORIGIN: 'http://127.0.0.1:5174',
        AUTH_SECRET: 'browser-fixture-secret-with-more-than-32-characters',
        MAIL_MODE: 'preview',
        GOOGLE_CLIENT_ID: '',
        GOOGLE_CLIENT_SECRET: '',
        OPENAI_API_KEY: '',
        GOONG_API_KEY: '',
        VIVU_DISCOVERY_GOOGLE_PLACES_KEY: '',
        NODE_ENV: 'test',
      },
    },
    {
      command: 'npm run dev -w @vivu/web -- --host 127.0.0.1 --port 5174 --strictPort',
      url: 'http://127.0.0.1:5174',
      reuseExistingServer: false,
      env: {
        API_PROXY_TARGET: 'http://127.0.0.1:3001',
        VITE_GOONG_MAPTILES_KEY: 'browser-map-fixture',
        VITE_GOOGLE_MAPS_EMBED_KEY: '',
      },
    },
  ],
});
