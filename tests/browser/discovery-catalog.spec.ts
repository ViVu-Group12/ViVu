import { test, expect } from '@playwright/test';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { Pool } from 'pg';

const root = process.cwd();
const origin = 'http://127.0.0.1:5174';
const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-Vivu-Request': '1' };
const local = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
const database = process.env.BROWSER_DATABASE_URL || local.BROWSER_DATABASE_URL;
const requireCjs = createRequire(resolve(root, 'package.json'));
const { importRecords } = requireCjs('./apps/api/scripts/discovery-source.cjs');
const catalogPlaces = requireCjs('./apps/api/scripts/catalog-places.json');

test.use({ timezoneId: 'UTC' });

test.beforeEach(async () => {
  if (
    !database ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(database).hostname) ||
    !new URL(database).pathname.endsWith('_browser')
  )
    throw new Error('Unsafe browser fixture database');
  const pool = new Pool({ connectionString: database });
  try {
    await pool.query('delete from auth_rate_limits');
    await pool.query('truncate discovery_records');
    await importRecords(pool, catalogPlaces);
  } finally {
    await pool.end();
  }
});

async function signIn(page: import('@playwright/test').Page) {
  const email = `discovery-${randomUUID()}@example.com`;
  expect(
    (
      await page.request.post('/api/v1/auth/registration/start', { headers, data: { email } })
    ).status(),
  ).toBe(200);
  const prefix = createHash('sha256').update(email).digest('hex');
  const folder = resolve(root, '.local/account-rebuild/mail');
  const files = (await readdir(folder)).filter((name) => name.startsWith(prefix)).sort();
  const code = JSON.parse(await readFile(resolve(folder, files.at(-1)!), 'utf8')).code as string;
  expect(
    (
      await page.request.post('/api/v1/auth/verify-email', { headers, data: { email, code } })
    ).status(),
  ).toBe(200);
  const password = 'Travel Safely!2026';
  expect(
    (
      await page.request.post('/api/v1/auth/register', {
        headers,
        data: { email, displayName: 'Catalog Traveler', password },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.post('/api/v1/auth/login', { headers, data: { email, password } })
    ).status(),
  ).toBe(200);
}

test('denies guest catalog entry and unauthenticated discovery API requests', async ({ page }) => {
  await page.goto('/discover');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Browse places as a guest/i })).toHaveCount(0);
  for (const path of [
    '/api/v1/discovery/records',
    '/api/v1/discovery/regions',
    '/api/v1/discovery/c33a0000-0000-4000-8000-000000000004',
    '/api/v1/discovery/c33a0000-0000-4000-8000-000000000004/contacts',
  ]) {
    expect((await page.request.get(path)).status()).toBe(401);
  }
  expect(
    (
      await page.request.post('/api/discovery/search', {
        headers,
        data: { mode: 'manual', confirmedFilters: { region: 'Đà Nẵng' } },
      })
    ).status(),
  ).toBe(401);
});

test('US009/US020 signed-in Explore filters, UTC source date, unknown states, and external contacts without API writes', async ({
  page,
  context,
}) => {
  await page.route('https://tiles.goong.io/assets/goong_map_web.json?*', (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [
          { id: 'background', type: 'background', paint: { 'background-color': '#eef3ed' } },
        ],
      },
    }),
  );
  await context.route('https://www.danang.intercontinental.com/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<html><head><title>InterContinental Contact</title></head><body>External contact page</body></html>',
    }),
  );

  await signIn(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My Trips', exact: true })).toBeVisible();

  // Destinations keeps its current UI without a standalone /discover link
  await page.getByRole('button', { name: 'Destinations', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Curated Vietnam Destinations', exact: true }),
  ).toBeVisible();
  await expect(page.locator('a[href="/discover"]')).toHaveCount(0);

  // Open signed-in Explore -> expand search -> Filters & place details
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await expect(page.getByRole('main', { name: 'Explore map' })).toBeVisible();
  await page.getByRole('button', { name: 'Expand places panel', exact: true }).click();
  await page.getByRole('button', { name: 'Filters & place details', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Explore filters' });
  await expect(panel).toBeVisible();

  // US009-AC01 & AC02: 11 seeded records across 3 pages, UTC source date 22/01/2026
  await expect(panel.getByText('Showing 4 of 11 places')).toBeVisible();
  await expect(panel.getByText(/danangfantasticity\.com.*22\/01\/2026/)).toBeVisible();
  const catalogButtons = panel.getByRole('button', { name: /^Details for / });
  await expect(catalogButtons).toHaveCount(4);
  const page1Labels = await catalogButtons.evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-label')),
  );
  await panel.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(panel.getByText('Showing 4 of 11 places')).toBeVisible();
  await expect(catalogButtons).toHaveCount(4);
  const page2Labels = await catalogButtons.evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-label')),
  );
  expect(page2Labels.some((label) => page1Labels.includes(label))).toBe(false);

  await panel.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(panel.getByText('Showing 3 of 11 places')).toBeVisible();
  await panel.getByRole('combobox', { name: 'Region' }).selectOption('Đà Nẵng');
  await panel.getByRole('button', { name: 'Restaurant', exact: true }).click();
  const beMan = panel.getByRole('heading', { name: 'Hải Sản Bé Mặn Đà Nẵng', exact: true });
  await expect(beMan).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'La Maison 1888' })).toBeVisible();
  await panel.getByRole('button', { name: 'Shellfish allergy' }).click();
  await expect(panel.getByText('Showing 1 of 1 places')).toBeVisible();
  await expect(beMan).toHaveCount(0);
  await expect(panel.getByText(/Unverified.*Ingredients and cross-contact/)).toBeVisible();
  await panel.getByRole('button', { name: 'Clear filters' }).click();
  // The unified search separates unknown prices from known matches.
  await panel.getByLabel('Region').selectOption('Đà Nẵng');
  await panel.getByRole('button', { name: 'Destination', exact: true }).click();
  await panel.getByLabel('Maximum price (VND)').fill('60000');
  await panel.getByRole('button', { name: 'Apply price', exact: true }).click();
  await expect(panel.getByText(/Unverified.*Price/).first()).toBeVisible();
  await expect(
    panel.getByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng', exact: true }),
  ).toBeVisible();
  await expect(
    panel.getByRole('heading', { name: 'Bảo tàng Điêu khắc Chăm Đà Nẵng', exact: true }),
  ).toBeVisible();

  // US020-AC04: missing channels explained separately with neither link
  await panel.getByRole('button', { name: 'Details for Bảo tàng Mỹ thuật Đà Nẵng' }).click();
  const detail = panel.locator('.explore-detail');
  await expect(
    detail.getByRole('heading', { name: 'Bảo tàng Mỹ thuật Đà Nẵng', exact: true }),
  ).toBeVisible();
  await expect(detail.getByText('22/01/2026', { exact: true })).toBeVisible();
  await expect(detail.getByText('No verified website.')).toBeVisible();
  await expect(detail.getByText('No verified phone number.')).toBeVisible();
  await expect(detail.getByRole('link', { name: 'Open website' })).toHaveCount(0);
  await expect(detail.locator('a[href^="tel:"]')).toHaveCount(0);
  await detail.getByRole('button', { name: 'Back to results', exact: true }).click();

  // Unknown evidence is labelled and never presented as verified.
  await panel.getByRole('button', { name: 'Peanut allergy', exact: true }).click();
  await expect(panel.getByText(/Unverified.*Ingredients and cross-contact/).first()).toBeVisible();

  // Clear filters and inspect InterContinental Danang Sun Peninsula Resort (US009-AC03 & US020-AC01..03)
  await panel.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(panel.getByText('Showing 4 of 11 places')).toBeVisible();

  await panel.getByRole('button', { name: 'Next', exact: true }).click();
  const apiWrites: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method()))
      apiWrites.push(`${request.method()} ${request.url()}`);
  });

  await panel
    .getByRole('button', { name: 'Details for InterContinental Danang Sun Peninsula Resort' })
    .click();
  await expect(
    detail.getByRole('heading', {
      name: 'InterContinental Danang Sun Peninsula Resort',
      exact: true,
    }),
  ).toBeVisible();
  await expect(detail.locator('.explore-facts dd')).toHaveText(['Unknown', 'Unknown', 'Unknown']);
  await expect(detail.getByText(/No information available\./)).toBeVisible();

  const website = detail.getByRole('link', { name: 'Open website', exact: true });
  await expect(website).toHaveAttribute(
    'href',
    'https://www.danang.intercontinental.com/contact-us/',
  );
  await expect(website).toHaveAttribute('target', '_blank');
  await expect(website).toHaveAttribute('rel', 'noopener noreferrer');

  const phone = detail.getByRole('link', { name: 'Call +842363938888', exact: true });
  await expect(phone).toHaveAttribute('href', 'tel:+842363938888');

  const [popup] = await Promise.all([context.waitForEvent('page'), website.click()]);
  await popup.waitForLoadState('domcontentloaded');
  expect(popup.url()).toBe('https://www.danang.intercontinental.com/contact-us/');
  await popup.close();

  expect(apiWrites).toEqual([]);
});
