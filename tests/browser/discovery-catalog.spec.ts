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
    // Let PostgreSQL clear listing references without deleting the listings.
    await pool.query('delete from discovery_records');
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

  // US009-AC01 & AC02: 6 seeded records across 2 pages, UTC source date 22/01/2026
  await expect(panel.getByText('Showing 4 of 6 places')).toBeVisible();
  await expect(panel.getByText(/danangfantasticity\.com.*22\/01\/2026/)).toBeVisible();
  const catalogButtons = panel.getByRole('button', { name: /^Details for / });
  await expect(catalogButtons).toHaveCount(4);
  const page1Labels = await catalogButtons.evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-label')),
  );
  await panel.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(panel.getByText('Showing 2 of 6 places')).toBeVisible();
  await expect(catalogButtons).toHaveCount(2);
  const page2Labels = await catalogButtons.evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-label')),
  );
  expect(page2Labels.some((label) => page1Labels.includes(label))).toBe(false);

  // Apply Đà Nẵng + Destination + max price 60000 -> 2 museums
  await panel.getByLabel('Region').selectOption('Đà Nẵng');
  await panel.getByRole('button', { name: 'Destination', exact: true }).click();
  await panel.getByLabel('Maximum price (VND)').fill('60000');
  await panel.getByRole('button', { name: 'Apply price', exact: true }).click();
  await expect(panel.getByText('Showing 2 of 2 places')).toBeVisible();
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

  // Unknown dietary evidence must exclude matches explicitly
  await panel.getByRole('button', { name: 'Peanut allergy', exact: true }).click();
  await expect(panel.getByText(/No results with verified ingredient/)).toBeVisible();

  // Clear filters and inspect InterContinental Danang Sun Peninsula Resort (US009-AC03 & US020-AC01..03)
  await panel.getByRole('button', { name: 'Clear filters', exact: true }).click();
  await expect(panel.getByText('Showing 4 of 6 places')).toBeVisible();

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

for (const source of ['catalog', 'Goong'] as const) {
  test(`US009 unified ${source} search opens a map detail and only drafts an activity`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route('https://tiles.goong.io/assets/goong_map_web.json?*', (route) =>
      route.fulfill({
        json: {
          version: 8,
          sources: {},
          layers: [{ id: 'base', type: 'background', paint: { 'background-color': '#eef3ed' } }],
        },
      }),
    );
    const other = { id: 'cafe-external', name: 'Cafe Goong', category: 'cafe', address: 'Hanoi' };
    await page.route('**/api/v1/maps/places?*', (route) =>
      route.fulfill({ json: { items: [other], source: 'Goong' } }),
    );
    await page.route('**/api/v1/maps/places/cafe-external', (route) =>
      route.fulfill({ json: { ...other, source: 'Goong', lat: 21.03, lng: 105.85 } }),
    );
    await signIn(page);
    expect(
      (
        await page.request.post('/api/trips', {
          headers,
          data: {
            title: 'Explore draft',
            destination: 'Da Nang',
            startDate: '2099-12-01',
            endDate: '2099-12-03',
            timezone: 'Asia/Ho_Chi_Minh',
          },
        })
      ).status(),
    ).toBe(201);
    await page.goto('/');
    await page.getByRole('button', { name: 'Open Map', exact: true }).click();
    await page.getByRole('button', { name: 'Expand places panel' }).click();
    const term = source === 'catalog' ? 'bao tang my thuat' : 'Cafe Goong';
    const name = source === 'catalog' ? 'Bảo tàng Mỹ thuật Đà Nẵng' : other.name;
    const compact = page.getByRole('region', { name: 'Find places with Goong' });
    await compact.getByRole('searchbox').fill(term);
    await compact.getByRole('button', { name: 'Details for ' + name, exact: true }).click();
    await expect(
      page.locator('.unified-detail').getByRole('heading', { name, exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Back to results', exact: true }).click();
    await expect(compact.getByRole('searchbox')).toHaveValue(term);
    await page.getByRole('button', { name: 'Filters & place details' }).click();
    const panel = page.getByRole('region', { name: 'Explore filters' });
    await expect(panel.getByRole('button', { name: /Map search|Tiếng Việt/ })).toHaveCount(0);
    const input = panel.getByRole('searchbox');
    await expect(input).toHaveValue(term);
    await input.press('Enter');

    await panel.getByRole('button', { name: 'Details for ' + name, exact: true }).click();
    const detail = panel.locator('.unified-detail');
    await expect(detail.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.locator('.vietnam-place-marker')).toHaveCount(1);
    if (source === 'Goong') {
      await expect(detail.locator('.explore-photo-fallback img')).toBeVisible();
      await expect(detail.getByRole('link', { name: 'Open in Goong Maps' })).toHaveClass(
        /explore-link-btn/,
      );
      await expect(detail.getByText(/ViVu reviews are unavailable/)).toBeVisible();
    }
    await detail.getByRole('button', { name: 'Add to Trip', exact: true }).click();
    await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue(name);
    await expect(page.locator('.itinerary-select')).toHaveCount(0);
  });
}

for (const width of [1440, 390]) {
  test(`US009-AC17 compact cards focus their pin and keep each button separate at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://tiles.goong.io/assets/goong_map_web.json?*', (route) =>
      route.fulfill({
        json: {
          version: 8,
          sources: {},
          layers: [{ id: 'base', type: 'background', paint: { 'background-color': '#eef3ed' } }],
        },
      }),
    );
    await page.route('**/api/v1/maps/places?*', (route) =>
      route.fulfill({ json: { items: [], source: 'Goong' } }),
    );
    await signIn(page);
    expect(
      (
        await page.request.post('/api/trips', {
          headers,
          data: {
            title: 'Compact cards',
            destination: 'Da Nang',
            startDate: '2099-12-01',
            endDate: '2099-12-03',
            timezone: 'Asia/Ho_Chi_Minh',
          },
        })
      ).status(),
    ).toBe(201);
    await page.goto('/');
    await page.getByRole('button', { name: 'Open Map', exact: true }).click();
    await page.getByRole('button', { name: 'Expand places panel' }).click();
    await expect(page.getByLabel('Interactive Vietnam map')).toHaveAttribute('aria-busy', 'false');
    await page.getByRole('searchbox', { name: 'Search Vietnam places' }).fill('bao tang');
    const name = 'Bảo tàng Mỹ thuật Đà Nẵng';
    const other = 'Bảo tàng Điêu khắc Chăm Đà Nẵng';
    const card = (title: string) =>
      page
        .getByRole('region', { name: 'ViVu catalog' })
        .getByRole('listitem')
        .filter({ hasText: title });
    const selected = page.locator('button.vietnam-place-marker');
    const popup = page.locator('.maplibregl-popup');

    // The title button covers the card, so click the real point without an overlay check.
    await card(name).locator('.goong-place-photo').click({ force: true });
    await expect(card(name)).toHaveClass('is-selected');
    await expect(selected).toHaveAccessibleName('Map pin ' + name);
    await expect(popup).toContainText(name);
    await expect(page.locator('.unified-detail')).toHaveCount(0);

    await card(other).getByText(other, { exact: true }).click({ force: true });
    await expect(card(name)).not.toHaveClass('is-selected');
    await expect(selected).toHaveAccessibleName('Map pin ' + other);

    const show = card(name).getByRole('button', { name: `Show ${name} on map` });
    await show.focus();
    await page.keyboard.press('Enter');
    await expect(selected).toHaveAccessibleName('Map pin ' + name);
    await expect(show).toBeFocused();

    const details = card(name).getByRole('button', { name: 'Details for ' + name });
    const add = card(name).getByRole('button', { name: 'Add to Trip', exact: true });
    const [detailsBox, addBox] = [await details.boundingBox(), await add.boundingBox()];
    expect(detailsBox!.height).toBe(addBox!.height);
    expect(detailsBox!.y).toBe(addBox!.y);
    const marker = await selected.boundingBox();
    expect(marker!.width).toBeCloseTo(marker!.height, 0);

    await details.click();
    const detail = page.locator('.unified-detail');
    await expect(detail.getByRole('heading', { name, exact: true })).toBeVisible();
    await detail.getByRole('button', { name: 'Back to results', exact: true }).click();
    await expect(card(name)).toHaveClass('is-selected');
    await add.click();
    await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue(name);
    await expect(page.locator('.itinerary-select')).toHaveCount(0);
  });
}

test('US009-AC18 serves all curated JPEGs and renders the same restaurant on card and Detail', async ({
  page,
}) => {
  const venues = requireCjs('./apps/api/scripts/hanoi-restaurants.json');
  const [venue] = venues;
  const pool = new Pool({ connectionString: database });
  try {
    await importRecords(pool, [venue]);
  } finally {
    await pool.end();
  }
  await page.route('https://tiles.goong.io/**', (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await signIn(page);
  await page.goto('/');
  await page.evaluate(
    async (urls: string[]) => {
      await Promise.all(
        urls.map(async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
        }),
      );
    },
    venues.map((v: { photoUrls: string[] }) => v.photoUrls[0]),
  );
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await page.getByRole('button', { name: 'Expand places panel', exact: true }).click();
  await page.getByRole('button', { name: 'Filters & place details', exact: true }).click();
  const panel = page.getByRole('region', { name: 'Explore filters' });
  await panel.getByLabel('Region').selectOption(venue.region);
  const image = panel.locator('img[src="' + venue.photoUrls[0] + '"]');
  await expect(image).toBeVisible();
  await panel.getByRole('button', { name: 'Details for ' + venue.name, exact: true }).click();
  await expect(panel.locator('.explore-detail img')).toHaveAttribute('src', venue.photoUrls[0]);
  await expect
    .poll(() =>
      panel
        .locator('.explore-detail img')
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
});
