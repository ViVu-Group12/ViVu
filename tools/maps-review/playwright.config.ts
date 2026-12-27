import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

export default defineConfig({
  testDir: resolve(__dirname, 'tests'),
  outputDir: resolve(__dirname, '../../test-results/map-review'),
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:5180', channel: process.env.MAP_REVIEW_BROWSER || undefined, screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  webServer: { command: 'npm run review:maps', cwd: resolve(__dirname, '../..'), url: 'http://127.0.0.1:5180', reuseExistingServer: false },
});
