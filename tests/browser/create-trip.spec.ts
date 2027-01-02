import { test, expect } from '@playwright/test';
import { randomUUID, createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { Pool } from 'pg';

const headers = {
  Origin: 'http://127.0.0.1:5174',
  'Content-Type': 'application/json',
  'X-Vivu-Request': '1',
};
test.beforeEach(async ({ page }) => {
  const url = process.env.BROWSER_DATABASE_URL;
  if (
    !url ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith('_browser')
  )
    throw new Error('Unsafe browser fixture database');
  const pool = new Pool({ connectionString: url });
  try {
    await pool.query('delete from auth_rate_limits');
  } finally {
    await pool.end();
  }
  const email = `trip-ui-${randomUUID()}@example.com`;
  expect(
    (
      await page.request.post('/api/v1/auth/registration/start', { headers, data: { email } })
    ).status(),
  ).toBe(200);
  const folder = resolve('.local/account-rebuild/mail');
  const prefix = createHash('sha256').update(email).digest('hex');
  const files = (await readdir(folder)).filter((name) => name.startsWith(prefix)).sort();
  const code = JSON.parse(await readFile(resolve(folder, files.at(-1)!), 'utf8')).code;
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
        data: { email, displayName: 'Trip Traveler', password },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.post('/api/v1/auth/login', { headers, data: { email, password } })
    ).status(),
  ).toBe(200);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'My Trips', exact: true })).toBeVisible();
});

async function openExploreSearch(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: 'Expand places panel', exact: true }).click();
  await expect(page.getByRole('searchbox', { name: 'Search Vietnam places' })).toBeVisible();
}

async function fill(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: '+ Plan New Trip' }).click();
  await expect(
    page.getByRole('heading', { name: 'Create Travel Group', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Start Blank' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByLabel('Group name', { exact: true }).fill('A few days in Hoi An');
  await page.getByLabel('Destination', { exact: true }).fill('Hoi An, Vietnam');
  await page.getByLabel('Start date', { exact: true }).fill('2099-12-01');
  await page.getByLabel('End date', { exact: true }).fill('2099-12-03');
}

// Supply a deterministic interpretation while exercising real catalog retrieval.
async function museumSearch(page: import('@playwright/test').Page) {
  await page.route('**/api/discovery/search', async (route) => {
    expect(route.request().postDataJSON().mode).toBe('natural');
    await route.continue({
      postData: JSON.stringify({
        mode: 'manual',
        confirmedFilters: { region: 'Đà Nẵng', placeTypes: ['museum'] },
      }),
    });
  });
  const assistant = page.getByRole('complementary', { name: 'Trip Assistant' });
  await expect(assistant.getByText('Editable filters')).toHaveCount(0);
  await assistant.getByLabel('Natural-language search').fill('A museum in Đà Nẵng');
  await assistant.getByRole('button', { name: 'Ask' }).click();
}

test('US019 Explore searches the catalog and opens an unsaved Trip form', async ({ page }) => {
  await goongFixture(page);
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await page.getByRole('button', { name: 'Open Trip Assistant' }).click();
  const assistant = page.getByRole('complementary', { name: 'Trip Assistant' });
  const responsePromise = page.waitForResponse((response) =>
    response.url().endsWith('/api/discovery/search'),
  );
  await museumSearch(page);
  expect((await responsePromise).status()).toBe(200);
  await assistant.getByRole('button', { name: 'Select on map' }).click();
  const result = assistant.getByRole('complementary', { name: 'Map selection' });
  await expect(result.getByRole('link', { name: 'Open on Google Maps' })).toBeVisible();
  await result.getByRole('button', { name: 'Use area in Trip form' }).click();
  await expect(page.getByLabel('Destination', { exact: true })).toHaveValue('Đà Nẵng');
  const trips = await page.request.get('/api/trips');
  expect((await trips.json()).items).toEqual([]);
});

test('live map endpoints reject direct anonymous requests before query processing', async ({
  request,
}) => {
  // Invalid provider input also ensures this regression test cannot spend real Goong quota.
  for (const path of ['/api/v1/maps/places?q=x&lat=21&lng=105', '/api/v1/maps/places/bad%20id']) {
    const response = await request.get(path);
    expect(response.status()).toBe(401);
    expect(await response.json()).toMatchObject({ code: 'UNAUTHENTICATED' });
  }
});

test('Recommended and Itinerary switch both ways for the same trip and protect drafts', async ({
  page,
}) => {
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/activities'))
      writes.push(request.url());
  });
  await fill(page);
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await page.getByRole('button', { name: 'Open Map', exact: true }).click();
  await openExploreSearch(page);
  const exploreUrl = page.url();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
    await expect(page.getByRole('main', { name: 'Daily itinerary' })).toBeVisible();
    const sidebar = page.getByRole('region', { name: 'Find places with Goong' });
    await expect(sidebar.getByRole('region', { name: 'Trip schedule' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Day 1', exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open Trip Assistant' })).toBeVisible();
    if (width === 1440) {
      const bounds = await sidebar.boundingBox();
      expect(bounds!.x).toBeLessThan(50);
      expect(bounds!.width).toBe(400);
      await expect(page.getByRole('searchbox', { name: 'Search Vietnam places' })).toHaveCount(0);
      expect(
        await sidebar.evaluate((element) => element.scrollHeight <= element.clientHeight),
      ).toBe(true);
      await expect(
        page.getByRole('button', { name: '+ Add Activity', exact: true }),
      ).toBeInViewport();
      await page.screenshot({ path: 'test-results/itinerary-unified-desktop.png', fullPage: true });
    } else {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: 'test-results/itinerary-unified-mobile.png', fullPage: true });
    }
    await page.getByRole('tab', { name: 'Recommended', exact: true }).click();
    await expect(page.getByRole('main', { name: 'Explore map' })).toBeVisible();
    await expect(page).toHaveURL(exploreUrl);
    await openExploreSearch(page);
    await expect(page.getByRole('tab', { name: 'Recommended', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  }
  await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  await page.getByLabel('Activity name', { exact: true }).fill('Keep this draft');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('tab', { name: 'Recommended', exact: true }).click();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('Keep this draft');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('tab', { name: 'Recommended', exact: true }).click();
  await expect(page.getByRole('main', { name: 'Explore map' })).toBeVisible();
  await expect(page).toHaveURL(exploreUrl);
  expect(writes).toEqual([]);
});

async function goongFixture(page: import('@playwright/test').Page) {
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
  await page.route('**/api/v1/maps/places?*', (route) =>
    route.fulfill({
      json: {
        source: 'Goong',
        items: [{ id: 'cafe-demo', name: 'Cafe demo', address: 'Hanoi', category: 'cafe' }],
      },
    }),
  );
  await page.route('**/api/v1/maps/places/cafe-demo', (route) =>
    route.fulfill({
      json: {
        id: 'cafe-demo',
        name: 'Cafe demo',
        address: 'Hanoi',
        category: 'cafe',
        lat: 21.03,
        lng: 105.85,
        source: 'Goong',
      },
    }),
  );
}

test('Figma A2 and A3 show live cards and a persisted three-stop timeline', async ({ page }) => {
  // Use a real catalog UUID even when this test runs alone on an empty browser database.
  const requireCjs = createRequire(resolve(process.cwd(), 'package.json'));
  const { importRecords } = requireCjs('./apps/api/scripts/discovery-source.cjs');
  const records = requireCjs('./apps/api/scripts/catalog-places.json');
  const pool = new Pool({ connectionString: process.env.BROWSER_DATABASE_URL });
  try {
    await importRecords(
      pool,
      records.filter((row: { name: string }) => row.name === 'Phố cổ Hội An'),
    );
  } finally {
    await pool.end();
  }
  const catalog = page.getByRole('region', { name: 'ViVu catalog' });
  const goong = page.getByRole('region', { name: 'Goong suggestions' });
  let tileStyles = 0;
  page.on('request', (request) => {
    if (request.url().includes('tiles.goong.io/assets/goong_map_web.json')) tileStyles++;
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await goongFixture(page);
  await fill(page);
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await page.getByRole('button', { name: 'Open Map', exact: true }).click();
  await openExploreSearch(page);
  await page.getByRole('button', { name: 'Show Cafe demo on map', exact: true }).last().click();
  await expect(goong.getByRole('listitem')).toHaveCount(1);
  await expect(catalog.getByRole('button', { name: 'Details for Phố cổ Hội An' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open Trip Assistant' })).toBeVisible();
  await page.screenshot({ path: 'test-results/figma-a2-live-desktop.png', fullPage: true });
  const originalCanvas = await page.locator('.maplibregl-canvas').elementHandle();
  const originalHeading = (await page.locator('.trip-map-heading').textContent())!;
  await page.getByRole('button', { name: 'Filters & place details', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Explore filters' })).toBeVisible();
  await page.getByRole('button', { name: 'Collapse places panel', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Find places with Goong' })).toBeHidden();
  await openExploreSearch(page);
  await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Day 1', exact: false })).toBeVisible();
  expect(await originalCanvas!.evaluate((node) => node.isConnected)).toBe(true);
  expect(tileStyles).toBe(1);
  await expect(page.locator('.trip-map-heading')).toHaveText(originalHeading);
  await page.getByRole('tab', { name: 'Recommended', exact: true }).click();
  await openExploreSearch(page);
  await expect(page.getByRole('searchbox', { name: 'Search Vietnam places' })).toBeVisible();
  expect(await originalCanvas!.evaluate((node) => node.isConnected)).toBe(true);
  expect(tileStyles).toBe(1);
  await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Day 1', exact: false })).toBeVisible();
  for (const [title, start, end] of [
    ['My Khe Beach', '08:30', '11:00'],
    ['Non Nuoc Coast', '13:30', '15:30'],
    ['Hoi An Ancient Town', '17:30', '21:00'],
  ]) {
    await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
    await page.getByLabel('Activity name', { exact: true }).fill(title);
    await page.getByLabel('Start time', { exact: true }).fill(start);
    await page.getByLabel('End time', { exact: true }).fill(end);
    await page.getByRole('button', { name: 'Save activity', exact: true }).click();
    await expect(page.getByLabel('Activity name', { exact: true })).toHaveCount(0);
  }
  await page.reload();
  await expect(page.locator('.itinerary-select')).toHaveCount(3);
  await page.locator('.itinerary-select').first().click();
  await expect(page.getByRole('button', { name: 'Open Trip Assistant' })).toBeVisible();
  await page.screenshot({ path: 'test-results/figma-a3-saved-desktop.png', fullPage: true });
  await page.getByRole('tab', { name: 'Recommended', exact: true }).click();
  await openExploreSearch(page);
  await expect(page.getByRole('searchbox', { name: 'Search Vietnam places' })).toHaveValue(
    'Hoi An, Vietnam',
  );
  await expect(goong.getByRole('listitem')).toHaveCount(1);
  await expect(catalog.getByRole('button', { name: 'Details for Phố cổ Hội An' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Itinerary', exact: true }).locator('b')).toHaveText(
    '3',
  );
  await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
  await page.getByRole('button', { name: 'Open Trip Assistant' }).click();
  const unifiedAssistant = page.getByRole('complementary', { name: 'Trip Assistant' });
  await expect(unifiedAssistant).toBeVisible();
  await expect(unifiedAssistant).not.toContainText('AI not connected yet');
  await unifiedAssistant.getByLabel('Natural-language search').fill('Best time to visit Hoi An?');
  await page.getByRole('tab', { name: 'Recommended', exact: true }).click();
  await expect(unifiedAssistant).toBeVisible();
  await expect(unifiedAssistant.getByLabel('Natural-language search')).toHaveValue(
    'Best time to visit Hoi An?',
  );
  await unifiedAssistant.getByRole('button', { name: 'Close Trip Assistant' }).click();
  await expect(page.getByRole('button', { name: 'Open Trip Assistant' })).toBeVisible();
});

test('Goong search uses the real MapLibre worker, marker and safe popup', async ({ page }) => {
  await goongFixture(page);
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await openExploreSearch(page);
  await expect(page.getByLabel('Interactive Vietnam map')).toHaveAttribute('aria-busy', 'false');
  await page.getByRole('searchbox', { name: 'Search Vietnam places' }).fill('Cafe demo');
  await page.getByRole('button', { name: 'Show Cafe demo on map', exact: true }).last().click();
  await expect(page.locator('.vietnam-place-marker')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Open in Goong Maps ↗' })).toHaveAttribute(
    'href',
    'https://maps.goong.io/?pid=cafe-demo',
  );
  const panel = page.getByRole('region', { name: 'Find places with Goong' });
  await expect(panel).toHaveCount(1);
  await expect(panel.getByRole('tab', { name: 'Recommended', exact: true })).toBeVisible();
  await expect(page.getByPlaceholder('Filter example cards…')).toHaveCount(0);
  const bounds = await panel.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeLessThan(50);
  expect(bounds!.width).toBeLessThanOrEqual(400);
  const detail = await page.locator('.vietnam-poi-results li.is-selected').boundingBox();
  expect(detail).not.toBeNull();
  expect(detail!.x).toBeGreaterThanOrEqual(bounds!.x);
  expect(detail!.x + detail!.width).toBeLessThanOrEqual(bounds!.x + bounds!.width);
  await page.screenshot({ path: 'test-results/goong-map-desktop.png', fullPage: true });
});

test('Goong category filters and text search support mobile results', async ({ page }) => {
  await goongFixture(page);
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await openExploreSearch(page);
  await expect(page.getByLabel('Interactive Vietnam map')).toHaveAttribute('aria-busy', 'false');
  const categories = page.getByRole('group', { name: 'Place categories' });
  await expect(categories.getByRole('button')).toHaveText([
    'Destination',
    'Local food',
    'Restaurant',
    'Hotel',
  ]);
  for (const button of await categories.getByRole('button').all()) {
    await expect(button).toBeEnabled();
  }
  const food = categories.getByRole('button', { name: 'Local food', exact: true });
  const categorySearch = page.waitForResponse(
    (response) => new URL(response.url()).searchParams.get('category') === 'local-food',
  );
  await food.click();
  expect((await categorySearch).ok()).toBe(true);
  await expect(food).toHaveAttribute('aria-pressed', 'true');
  await food.click();
  await expect(food).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('searchbox', { name: 'Search Vietnam places' }).fill('Cafe demo');
  await expect(page.locator('.vietnam-poi-marker')).toHaveCount(1);
  await page.locator('.vietnam-poi-marker').click();
  await expect(page.locator('.vietnam-poi-results li.is-selected')).toContainText('Cafe demo');
  await page.getByRole('button', { name: 'Search this area', exact: true }).click();
  await expect(page.locator('.vietnam-poi-marker')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Show Cafe demo on map', exact: true }).last().click();
  await expect(
    page.locator('.vietnam-poi-results').getByRole('button', { name: 'Add to Trip', exact: true }),
  ).toBeVisible();
  await expect(categories.locator('[aria-pressed="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const panelBounds = await page
    .getByRole('region', { name: 'Find places with Goong' })
    .boundingBox();
  const mapBounds = await page.getByLabel('Interactive Vietnam map').boundingBox();
  expect(panelBounds!.y).toBeGreaterThanOrEqual(mapBounds!.y + mapBounds!.height);
  await page.screenshot({ path: 'test-results/goong-map-mobile.png', fullPage: true });
});

test('My Trips includes saved trips beyond the first API page', async ({ page }) => {
  for (let index = 1; index <= 21; index++)
    expect(
      (
        await page.request.post('/api/trips', {
          headers,
          data: {
            title: `Demo trip ${index}`,
            destination: 'Da Nang',
            startDate: '2099-12-01',
            endDate: '2099-12-03',
            timezone: 'Asia/Ho_Chi_Minh',
          },
        })
      ).status(),
    ).toBe(201);
  await page.reload();
  await expect(page.locator('.planner-trip-card')).toHaveCount(21);
  await expect(page.getByRole('tab', { name: 'Upcoming (21)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Demo trip 21', exact: true })).toBeVisible();
});

test('US018-AC09 opens seeded Hoi An reviews and handles expiry on submission', async ({
  page,
}) => {
  const requireCjs = createRequire(resolve('package.json'));
  const { importRecords } = requireCjs('./apps/api/scripts/discovery-source.cjs');
  const catalog = requireCjs('./apps/api/scripts/catalog-places.json');
  const hoiAn = catalog.find(
    (place: { providerId: string }) => place.providerId === 'curated:hoi-an-old-town',
  );
  expect(hoiAn).toBeDefined();
  const pool = new Pool({ connectionString: process.env.BROWSER_DATABASE_URL });
  try {
    await importRecords(pool, [hoiAn]);
  } finally {
    await pool.end();
  }
  await page.getByRole('button', { name: 'Destinations', exact: true }).click();
  await page
    .locator('.destination-card')
    .filter({ hasText: 'Hoi An Ancient Town' })
    .getByRole('button', { name: 'Details' })
    .click();
  const reviewsPath = '/api/discovery/' + hoiAn.id + '/reviews';
  const loaded = page.waitForResponse((response) => response.url().endsWith(reviewsPath));
  await page.getByRole('button', { name: 'View Reviews', exact: true }).click();
  expect((await loaded).status()).toBe(200);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText(/No public reviews yet \(0 reviews\)/)).toBeVisible();
  await page.getByRole('button', { name: '+ Write a review (optional)' }).click();
  await expect(page.getByLabel('Your experience')).toBeVisible();
  await page.screenshot({ path: 'test-results/buttons-place-detail.png', fullPage: true });
  await page.getByLabel('Your experience').fill('I enjoyed the lanterns in the old town.');
  expect((await page.request.post('/api/v1/auth/logout', { headers })).ok()).toBe(true);
  const submitted = page.waitForResponse(
    (response) => response.url().endsWith(reviewsPath) && response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Submit review' }).click();
  expect((await submitted).status()).toBe(401);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.getByText('Your session expired. Please sign in again.')).toBeVisible();
});

test('Figma navigation opens destinations, details, profile and future-feature messages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Destinations', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Curated Vietnam Destinations' })).toBeVisible();
  await expect(page.locator('.destination-card')).toHaveCount(6);
  await page.screenshot({ path: 'test-results/buttons-destinations.png', fullPage: true });
  await page.getByRole('button', { name: 'Highlands', exact: true }).click();
  await expect(page.locator('.destination-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Ba Na Hills', exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Curated Vietnam Destinations' })).toBeVisible();
  await page.getByRole('button', { name: 'Profile & settings', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Account & Travel Preferences' })).toBeVisible();
  await expect(page.getByLabel('Full name', { exact: true })).toHaveValue('Trip Traveler');
  await expect(page.getByText('VND (₫)', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save Preferences' })).toHaveCount(0);
  const vietnamese = page.getByRole('button', { name: 'Tiếng Việt', exact: true });
  await vietnamese.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Đăng ký đối tác', exact: true })).toBeVisible();
  await page.reload();
  await expect(vietnamese).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Đăng ký đối tác', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Đăng ký đối tác', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Hồ sơ doanh nghiệp & Xác minh' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(
    page.getByRole('heading', { name: 'Business Profile & Verification' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Profile & settings', exact: true }).click();
  await expect(page.getByRole('button', { name: 'English', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.screenshot({ path: 'test-results/buttons-profile.png', fullPage: true });
  await page.getByRole('button', { name: 'View My Trips (0)' }).click();
  await expect(
    page.getByRole('heading', { name: 'Your next adventure starts here' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Manage Group', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'ViVu', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Discover the world, your way.' })).toBeVisible();
  await page.screenshot({ path: 'test-results/buttons-home.png', fullPage: true });
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('main', { name: 'Explore map' })).toBeVisible();
  await openExploreSearch(page);
  await expect(page.getByRole('searchbox', { name: 'Search Vietnam places' })).toBeVisible();
  await page.screenshot({ path: 'test-results/buttons-explore.png', fullPage: true });
  await expect(page.getByRole('group', { name: 'Place categories' })).toBeVisible();
});

test('save draft survives reload and new navigation guards a suggested activity', async ({
  page,
}) => {
  await goongFixture(page);
  await fill(page);
  await page.getByRole('button', { name: 'Save Draft', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('this browser session');
  await page.reload();
  await page.getByRole('button', { name: '+ Plan New Trip' }).click();
  await expect(page.getByLabel('Group name', { exact: true })).toHaveValue('A few days in Hoi An');
  await page.getByRole('tab', { name: 'Start Blank' }).click();
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await expect(page.locator('.planner-trip-card')).toHaveCount(1);
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await openExploreSearch(page);
  await page.getByRole('searchbox', { name: 'Search Vietnam places' }).fill('Cafe demo');
  await page.getByRole('button', { name: 'Show Cafe demo on map', exact: true }).last().click();
  await page
    .locator('.vietnam-poi-results')
    .getByRole('button', { name: 'Add to Trip', exact: true })
    .click();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('Cafe demo');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.goBack();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('Cafe demo');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Destinations', exact: true }).click();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('Cafe demo');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Destinations', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Curated Vietnam Destinations' })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Profile & settings', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/buttons-profile-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Explore', exact: true }).click();
  await openExploreSearch(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/buttons-explore-mobile.png', fullPage: true });
});

test('My Trips uses the photo card layout and opens a separate Create Travel Group screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [title, destination] of [
    ['Da Nang – Hoi An', 'Da Nang'],
    ['Ha Long Bay Cruise', 'Ha Long'],
    ['Hoi An Lantern Escape', 'Hoi An'],
  ]) {
    expect(
      (
        await page.request.post('/api/trips', {
          headers,
          data: {
            title,
            destination,
            startDate: '2099-12-01',
            endDate: '2099-12-03',
            timezone: 'Asia/Ho_Chi_Minh',
          },
        })
      ).status(),
    ).toBe(201);
  }
  await page.reload();
  await expect(page.locator('.planner-trip-card')).toHaveCount(3);
  await expect(page.getByRole('tab', { name: 'Upcoming (3)' })).toBeVisible();
  const cards = await page.locator('.planner-trip-card').all();
  const boxes = await Promise.all(cards.map((card) => card.boundingBox()));
  expect(boxes.every((box) => box && box.width > 400 && box.y === boxes[0]!.y)).toBe(true);
  await expect(page.locator('.planner-trip-metadata').first()).toContainText('1 Traveler · Owner');
  await expect(page.locator('.planner-trip-metadata').first()).toContainText('— stops planned');
  await page.screenshot({ path: 'test-results/my-trips-desktop.png', fullPage: true });
  await page.getByRole('tab', { name: 'Completed (0)' }).click();
  await expect(page.getByRole('heading', { name: 'No completed trips yet' })).toBeVisible();
  await page.getByRole('tab', { name: 'Upcoming (3)' }).click();
  await page.getByRole('button', { name: '+ Plan New Trip' }).click();
  await expect(
    page.getByRole('heading', { name: 'Create Travel Group', exact: true }),
  ).toBeVisible();
  await expect(page.locator('.planner-trip-card')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create Group', exact: true })).toBeEnabled();
  await page.getByRole('tab', { name: 'My Plans (3)' }).click();
  await page.getByRole('button', { name: 'Create Group & Import Plan' }).click();
  await expect(page.getByRole('dialog')).toContainText('Importing plans');
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.screenshot({ path: 'test-results/create-travel-group-desktop.png', fullPage: true });
  await page.getByRole('button', { name: '← Back to My Trips' }).click();
  await expect(page.locator('.planner-trip-card')).toHaveCount(3);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/my-trips-mobile.png', fullPage: true });
});
test('Figma Trip form creates and edits a persisted private trip', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await fill(page);
  await expect(page.getByRole('heading', { name: '2. Invite Members' })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Import plan' })).toBeVisible();
  await expect(page.locator('.create-group-workspace')).toHaveCSS(
    'grid-template-columns',
    '744px 528px',
  );
  await page.screenshot({ path: 'test-results/create-trip-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(
    'Trip created. Choose Manage Group on your trip card to invite members and track shared expenses.',
  );
  await expect(page.locator('.planner-trip-card h2')).toHaveText('A few days in Hoi An');
  await page.reload();
  await page.getByLabel('Actions for A few days in Hoi An').click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(page.getByLabel('Group name', { exact: true })).toHaveValue('A few days in Hoi An');
  await expect(
    page.getByText(/Manage members, 6-character invitation codes, permissions/),
  ).toBeVisible();
  await expect(page.getByLabel('Invite email')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /invite/i })).toHaveCount(0);
  await page.getByLabel('Group name', { exact: true }).fill('Hoi An lantern escape');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.locator('.planner-trip-card h2')).toHaveText('Hoi An lantern escape');
  // Direct shortcut from Edit Travel Group (with unsaved-draft protection)
  await page.getByLabel('Actions for Hoi An lantern escape').click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Group name', { exact: true }).fill('Unsaved rename');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Manage Group & Expenses', exact: true }).click();
  await expect(page.getByLabel('Group name', { exact: true })).toHaveValue('Unsaved rename');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Manage Group & Expenses', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Hoi An lantern escape · Group & Expenses' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create Code' })).toBeVisible();
  await expect(page.locator('.collab-drawer, .expenses-panel')).toHaveCount(0);
  await page.getByRole('button', { name: 'Open Map', exact: true }).click();
  await openExploreSearch(page);
  await expect(page.getByRole('main', { name: 'Explore map' })).toBeVisible();
  await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Hoi An lantern escape', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Expenses', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Group', exact: true })).toHaveCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: 'Manage Group', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Hoi An lantern escape · Group & Expenses' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create Code' })).toBeVisible();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});
test('US004-AC08 reloads after a budget change and preserves edits across a concurrent update', async ({
  page,
}) => {
  await fill(page);
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  const actions = page.getByLabel('Actions for A few days in Hoi An');
  await expect(actions).toBeVisible();
  const {
    items: [trip],
  } = await (await page.request.get('/api/trips')).json();
  const path = `/api/trips/${trip.id}`;
  const budget = await page.request.patch(`/api/v1/trips/${trip.id}/budget`, {
    headers,
    data: { budget: '800000', expectedVersion: trip.version },
  });
  expect(budget.ok()).toBe(true);
  await actions.click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const name = page.getByLabel('Group name', { exact: true });
  const save = page.getByRole('button', { name: 'Save changes', exact: true });
  await name.fill('Hoi An evening');
  await save.click();
  await expect(page.locator('.planner-trip-card h2')).toHaveText('Hoi An evening');
  expect(await (await page.request.get(path)).json()).toMatchObject({
    title: 'Hoi An evening',
    version: trip.version + 2,
  });

  await page.getByLabel('Actions for Hoi An evening').click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await name.fill('Lantern weekend');
  const update = await page.request.patch(path, {
    headers,
    data: { destination: 'Hue', expectedVersion: trip.version + 2 },
  });
  expect(update.ok()).toBe(true);
  await save.click();
  await page.getByRole('button', { name: 'Review latest trip' }).click();
  await expect(page.getByLabel('Destination', { exact: true })).toHaveValue('Hue');
  await expect(name).toHaveValue('Lantern weekend');
  expect((await (await page.request.get(path)).json()).title).toBe('Hoi An evening');
  await save.click();
  await expect(page.locator('.planner-trip-card h2')).toHaveText('Lantern weekend');
  expect(await (await page.request.get(path)).json()).toMatchObject({
    title: 'Lantern weekend',
    destination: 'Hue',
    version: trip.version + 4,
  });
});

test('Figma Trip form remains usable on phones and preserves a failed draft', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fill(page);
  await page.route('**/api/trips', async (route) => {
    if (route.request().method() === 'POST')
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'UNAVAILABLE', message: 'Please try again shortly.' }),
      });
    else await route.continue();
  });
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Please try again shortly.');
  await expect(page.getByLabel('Group name', { exact: true })).toHaveValue('A few days in Hoi An');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/create-trip-mobile.png', fullPage: true });
  await page.unroute('**/api/trips');
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await expect(page.locator('.planner-trip-card h2')).toHaveText('A few days in Hoi An');
});

test('US019 Trip Assistant follows the traveler across pages and opens results in Recommended', async ({
  page,
}) => {
  await goongFixture(page);
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const assistant = page.getByRole('complementary', { name: 'Trip Assistant' });
  const question = assistant.getByLabel('Natural-language search');
  await button('Open Trip Assistant').click();
  await question.fill('A museum in Đà Nẵng');
  for (const name of ['ViVu', 'Destinations', 'Details', 'Profile & settings', 'Travel Planner']) {
    await button(name).first().click();
    await expect(assistant).toBeHidden();
    await button('Open Trip Assistant').click();
    await expect(assistant).toHaveCount(1);
    await expect(question).toHaveValue('A museum in Đà Nẵng');
  }
  await button('Minimize Trip Assistant').click();
  await button('+ Plan New Trip').click();
  await page.getByRole('tab', { name: 'Trip Assistant' }).click();
  await expect(question).toHaveValue('A museum in Đà Nẵng');
  await button('Minimize Trip Assistant').click();
  await button('Destinations').click();
  await button('Open Trip Assistant').click();
  await museumSearch(page);
  await assistant.getByRole('button', { name: 'View in Recommended' }).first().click();
  await expect(page.getByRole('main', { name: 'Explore map' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Bảo tàng/ }).first()).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Region' })).toHaveValue('Đà Nẵng');
  await expect(button('Back to previous search')).toHaveCount(0);
  await expect(button('Keep filters')).toHaveCount(0);
  expect((await (await page.request.get('/api/trips')).json()).items).toEqual([]);
});
