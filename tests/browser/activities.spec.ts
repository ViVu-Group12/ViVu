import { test, expect } from '@playwright/test';
import { randomUUID, createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Pool } from 'pg';

const origin = 'http://127.0.0.1:5174';
const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-Vivu-Request': '1' };

test.beforeEach(async () => {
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
});

async function start(page: import('@playwright/test').Page) {
  const email = `activity-${randomUUID()}@example.com`;
  expect(
    (
      await page.request.post('/api/v1/auth/registration/start', { headers, data: { email } })
    ).status(),
  ).toBe(200);
  const prefix = createHash('sha256').update(email).digest('hex');
  const folder = resolve('.local/account-rebuild/mail');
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
        data: { email, displayName: 'Activity Traveler', password },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.post('/api/v1/auth/login', { headers, data: { email, password } })
    ).status(),
  ).toBe(200);
  await page.goto('/');
  await page.getByRole('button', { name: '+ Plan New Trip', exact: true }).click();
  await page.getByLabel('Group name', { exact: true }).fill('Da Nang – Hoi An');
  await page.getByLabel('Destination', { exact: true }).fill('Da Nang');
  await page.getByLabel('Start date', { exact: true }).fill('2099-12-01');
  await page.getByLabel('End date', { exact: true }).fill('2099-12-03');
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await page.getByRole('button', { name: 'Open Map', exact: true }).click();
  await page.getByRole('button', { name: 'Expand places panel', exact: true }).click();
  await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A day full of possibilities' })).toBeVisible();
  return page.url().split('#trip/')[1];
}
async function add(
  page: import('@playwright/test').Page,
  title: string,
  start = '09:00',
  end = '10:00',
) {
  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  await page.getByLabel('Activity name', { exact: true }).fill(title);
  await page.getByLabel('Start time', { exact: true }).fill(start);
  await page.getByLabel('End time', { exact: true }).fill(end);
  await page.getByRole('button', { name: 'Save activity', exact: true }).click();
}

test('US005 Goong POIs create only an explicit activity draft until Save', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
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
        items: [{ id: 'issue9-cafe', name: 'Goong Cafe', address: 'Hanoi', category: 'cafe' }],
      },
    }),
  );
  await page.route('**/api/v1/maps/places/issue9-cafe', (route) =>
    route.fulfill({
      json: {
        id: 'issue9-cafe',
        name: 'Goong Cafe',
        address: 'Hanoi',
        category: 'cafe',
        lat: 21.03,
        lng: 105.85,
        source: 'Goong',
      },
    }),
  );
  await start(page);
  await expect(page.getByLabel('Interactive Vietnam map')).toHaveAttribute('aria-busy', 'false');
  await page.getByRole('button', { name: 'Find places on map' }).click();
  await expect(page.getByRole('button', { name: 'Local food', exact: true })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Search Vietnam places' }).fill('Goong Cafe');
  await page.getByRole('option').click();
  await expect(page.locator('.vietnam-place-marker')).toHaveCount(1);
  await expect(page.locator('.itinerary-select')).toHaveCount(0);
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add to day', exact: true }).click();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('Goong Cafe');
  await expect(page.locator('.itinerary-select')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save activity', exact: true }).click();
  await page.reload();
  await expect(page.locator('.itinerary-select')).toContainText('Goong Cafe');
  await page.locator('.itinerary-select').click();
  await page.getByRole('button', { name: 'Find places on map' }).click();
  await page.getByRole('combobox', { name: 'Search Vietnam places' }).fill('Goong Cafe');
  await page.getByRole('option').click();
  await expect(page.locator('.vietnam-place-marker')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const canvasBounds = await page.getByLabel('Interactive Vietnam map').boundingBox();
  const searchBounds = await page
    .getByRole('region', { name: 'Find places with Goong' })
    .boundingBox();
  expect(canvasBounds?.height).toBe(320);
  expect(searchBounds!.y).toBeGreaterThanOrEqual(canvasBounds!.y + canvasBounds!.height);
  await page.screenshot({ path: 'test-results/issue9-goong-mobile.png', fullPage: true });
});

test('US005-AC09 scrolls the full day between tabs and actions on a laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 720 });
  await start(page);
  for (const hour of [10, 12, 14]) {
    await add(page, `Stop ${hour}`, `${hour}:00`, `${hour + 1}:00`);
    await expect(page.locator('.itinerary-select').last()).toContainText(`Stop ${hour}`);
  }

  const body = page.locator('.itinerary-timeline');
  const tab = page.getByRole('tab', { name: 'Itinerary', exact: true });
  const dayNav = page.getByRole('navigation', { name: 'Trip days' });
  const addButton = page.getByRole('button', { name: '+ Add Activity', exact: true });
  const distances = page.getByRole('region', { name: 'Road distances' });
  const ordering = page.getByLabel('Order selected activities');
  await expect(dayNav).toBeInViewport({ ratio: 1 });
  await expect(distances).toBeInViewport();
  await expect(ordering).toBeInViewport();
  await expect(page.locator('.itinerary-select').first()).toBeInViewport();
  await expect(addButton).toBeInViewport({ ratio: 1 });
  const tabPosition = await tab.boundingBox();
  const dayNavPosition = await dayNav.boundingBox();
  const actionPosition = await addButton.boundingBox();
  await body.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(distances).not.toBeInViewport();
  await expect(ordering).not.toBeInViewport();
  await expect(page.locator('.itinerary-select').last()).toBeInViewport({ ratio: 1 });
  await expect(dayNav).toBeInViewport({ ratio: 1 });
  expect(await dayNav.boundingBox()).toEqual(dayNavPosition);
  expect(await tab.boundingBox()).toEqual(tabPosition);
  expect(await addButton.boundingBox()).toEqual(actionPosition);

  await page.getByRole('button', { name: /Day 2/ }).click();
  await expect(page.getByRole('heading', { name: 'A day full of possibilities' })).toBeVisible();
  await expect(addButton).toBeInViewport({ ratio: 1 });
});

test('US005 creates, reloads, edits and removes the selected day activity', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await start(page);
  await add(page, 'My Khe Beach');
  await expect(page.locator('.itinerary-notice')).toContainText('Activity saved');
  await page.reload();
  await expect(page.locator('.itinerary-select')).toContainText('My Khe Beach');
  await page.locator('.itinerary-select').click();
  await page
    .locator('.itinerary-card-actions')
    .getByRole('button', { name: 'Edit activity', exact: true })
    .click();
  await page.getByLabel('Activity name', { exact: true }).fill('Sunrise at My Khe');
  await page.getByLabel('Notes', { exact: false }).fill('Bring coffee & take a slow walk.');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.locator('.itinerary-select')).toContainText('Sunrise at My Khe');
  await page.screenshot({ path: 'test-results/itinerary-desktop.png', fullPage: true });
  const sidebar = page.getByRole('region', { name: 'Find places with Goong' });
  await expect(sidebar.getByRole('region', { name: 'Trip schedule' })).toBeVisible();
  const sidebarBounds = await sidebar.boundingBox();
  expect(sidebarBounds!.width).toBeLessThanOrEqual(400);
  expect(sidebarBounds!.x).toBeLessThan(50);
  await page.getByRole('button', { name: 'Day 2', exact: false }).click();
  await expect(page.getByRole('heading', { name: 'A day full of possibilities' })).toBeVisible();
  await page.getByRole('button', { name: 'Day 1', exact: false }).click();
  await page.locator('.itinerary-select').click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A day full of possibilities' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'A day full of possibilities' })).toBeVisible();
});

test('US006 cancel saves nothing and explicit overlap confirmation persists both activities', async ({
  page,
}) => {
  const tripId = await start(page);
  await add(page, 'Morning walk');
  await add(page, 'Breakfast', '09:30', '10:30');
  await expect(page.getByRole('heading', { name: 'Make time for something good' })).toBeVisible();
  await expect(page.getByText('Nothing has been saved yet.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  let data = await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json();
  expect(data.days[0].activities).toHaveLength(1);
  await add(page, 'Breakfast', '09:30', '10:30');
  await page.getByRole('button', { name: 'Keep overlap & save', exact: true }).click();
  await expect(page.getByText('Overlapping activities', { exact: true })).toBeVisible();
  data = await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json();
  expect(data.days[0].activities).toHaveLength(2);
});

test('US006-AC06 stale overlap confirmation preserves the draft and requires fresh review', async ({
  page,
}) => {
  const tripId = await start(page);
  await add(page, 'Morning walk');
  await expect(page.locator('.itinerary-notice')).toContainText('Activity saved');
  const original = await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json();
  const day = original.days[0];
  const activityPath = `/api/trips/${tripId}/days/${day.id}/activities`;
  const writes: { confirmOverlap: boolean; expectedVersion: number }[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === activityPath)
      writes.push(request.postDataJSON());
  });

  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  await page.getByLabel('Activity name', { exact: true }).fill('Breakfast draft');
  await page.getByLabel('Start time', { exact: true }).fill('09:30');
  await page.getByLabel('End time', { exact: true }).fill('10:30');
  await page.getByLabel('Notes', { exact: false }).fill('Keep this unsaved breakfast plan.');
  await page.getByRole('button', { name: 'Save activity', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Keep overlap & save', exact: true }),
  ).toBeVisible();
  expect((await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json()).days[0]).toEqual(
    day,
  );
  const concurrent = await page.request.post(activityPath, {
    headers,
    data: {
      title: 'Another tab',
      startAt: '2099-12-01T13:00:00+07:00',
      endAt: '2099-12-01T14:00:00+07:00',
      expectedVersion: day.itineraryVersion,
    },
  });
  expect(concurrent.status()).toBe(201);
  const latest = await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json();
  expect(latest.days[0].itineraryVersion).toBe(day.itineraryVersion + 1);
  const staleResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === activityPath,
  );
  await page.getByRole('button', { name: 'Keep overlap & save', exact: true }).click();
  const rejected = await staleResponse;
  expect(rejected.status()).toBe(409);
  expect((await rejected.json()).code).toBe('STALE_ITINERARY');
  expect(writes.at(-1)).toMatchObject({
    confirmOverlap: true,
    expectedVersion: day.itineraryVersion,
  });
  await expect(page.getByRole('button', { name: 'Reload Latest', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save activity', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Keep overlap & save', exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('Breakfast draft');
  await expect(page.getByLabel('Start time', { exact: true })).toHaveValue('09:30');
  await expect(page.getByLabel('End time', { exact: true })).toHaveValue('10:30');
  await expect(page.getByLabel('Notes', { exact: false })).toHaveValue(
    'Keep this unsaved breakfast plan.',
  );
  expect((await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json()).days[0]).toEqual(
    latest.days[0],
  );

  const writeCount = writes.length;
  await page.getByRole('button', { name: 'Reload Latest', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Save activity', exact: true })).toBeEnabled();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('Breakfast draft');
  await expect(page.getByRole('button', { name: 'Keep overlap & save', exact: true })).toHaveCount(
    0,
  );
  expect(writes).toHaveLength(writeCount);
  expect((await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json()).days[0]).toEqual(
    latest.days[0],
  );
  await page.getByRole('button', { name: 'Save activity', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Keep overlap & save', exact: true }),
  ).toBeVisible();
  expect(writes.at(-1)).toMatchObject({
    confirmOverlap: false,
    expectedVersion: latest.days[0].itineraryVersion,
  });
  expect((await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json()).days[0]).toEqual(
    latest.days[0],
  );
  await page.getByRole('button', { name: 'Keep overlap & save', exact: true }).click();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveCount(0);
  expect(writes.at(-1)).toMatchObject({
    confirmOverlap: true,
    expectedVersion: latest.days[0].itineraryVersion,
  });
  const saved = await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json();
  expect(saved.days[0].itineraryVersion).toBe(latest.days[0].itineraryVersion + 1);
  expect(saved.days[0].activities).toHaveLength(3);
  expect(saved.days[0].activities).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        title: 'Breakfast draft',
        startAt: '2099-12-01T02:30:00.000Z',
        endAt: '2099-12-01T03:30:00.000Z',
        note: 'Keep this unsaved breakfast plan.',
      }),
    ]),
  );
});

test('US005 stale drafts survive reload and require a fresh save', async ({ page }) => {
  const tripId = await start(page);
  await add(page, 'Morning walk');
  await page
    .locator('.itinerary-card-actions')
    .getByRole('button', { name: 'Edit activity', exact: true })
    .click();
  await page.getByLabel('Activity name', { exact: true }).fill('My unsaved name');
  const data = await (await page.request.get(`/api/trips/${tripId}/itinerary`)).json();
  const day = data.days[0];
  expect(
    (
      await page.request.post(`/api/trips/${tripId}/days/${day.id}/activities`, {
        headers,
        data: {
          title: 'Another tab',
          startAt: '2099-12-01T13:00:00+07:00',
          endAt: '2099-12-01T14:00:00+07:00',
          expectedVersion: day.itineraryVersion,
        },
      })
    ).status(),
  ).toBe(201);
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Reload Latest', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save changes', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Reload Latest', exact: true }).click();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveValue('My unsaved name');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.locator('.itinerary-select').first()).toContainText('My unsaved name');
  await expect(page.locator('.itinerary-select')).toHaveCount(2);
});

test('US005 activity forms and day controls remain usable on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await add(page, 'A quiet coffee');
  await add(page, 'Riverfront walk', '11:00', '12:00');
  await expect(page.locator('.itinerary-select').first()).toContainText('A quiet coffee');
  await expect(page.locator('.itinerary-select').last()).toContainText('Riverfront walk');
  await expect(page.getByLabel('Order selected activities')).toBeVisible();
  expect(
    await page.locator('.itinerary-timeline').evaluate((el) => el.scrollHeight <= el.clientHeight),
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  await expect(page.getByLabel('Activity name', { exact: true })).toBeFocused();
  await page.screenshot({ path: 'test-results/itinerary-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
});

test('switching Trips through a hash link never transfers an unsaved activity draft', async ({
  page,
}) => {
  await start(page);
  await page.getByRole('button', { name: '+ Add Activity', exact: true }).click();
  await page.getByLabel('Activity name', { exact: true }).fill('Draft belonging to the first trip');
  const response = await page.request.post('/api/trips', {
    headers,
    data: {
      title: 'Second plan',
      destination: 'Hue',
      startDate: '2099-12-01',
      endDate: '2099-12-02',
      timezone: 'Asia/Ho_Chi_Minh',
    },
  });
  expect(response.status()).toBe(201);
  const other = await response.json();
  page.once('dialog', (dialog) => dialog.accept());
  await page.evaluate((id) => {
    location.hash = `trip/${id}`;
  }, other.id);
  await expect(page.getByRole('heading', { name: 'Second plan', exact: true })).toBeVisible();
  await expect(page.getByLabel('Activity name', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'A day full of possibilities' })).toBeVisible();
});

test('US005 Viewer can read a real shared itinerary and cannot write through UI or API', async ({
  page,
}) => {
  await start(page);
  const me = await (await page.request.get('/api/v1/me')).json();
  const pool = new Pool({ connectionString: process.env.BROWSER_DATABASE_URL });
  const owner = randomUUID(),
    trip = randomUUID(),
    day = randomUUID(),
    activity = randomUUID();
  try {
    await pool.query('insert into users(id,email) values($1,$2)', [owner, `${owner}@example.com`]);
    await pool.query(
      "insert into trips(id,owner_id,title,destination,start_date,end_date,timezone) values($1,$2,'Shared coastal escape','Da Nang','2099-12-01','2099-12-01','Asia/Ho_Chi_Minh')",
      [trip, owner],
    );
    await pool.query(
      "insert into trip_members(trip_id,user_id,role) values($1,$2,'OWNER'),($1,$3,'VIEWER')",
      [trip, owner, me.id],
    );
    await pool.query("insert into trip_days(id,trip_id,date) values($1,$2,'2099-12-01')", [
      day,
      trip,
    ]);
    await pool.query(
      "insert into activities(id,trip_day_id,title,start_at,end_at) values($1,$2,'Shared river walk','2099-12-01T09:00+07:00','2099-12-01T10:00+07:00')",
      [activity, day],
    );
  } finally {
    await pool.end();
  }
  await page.goto(`/#trip/${trip}`);
  await expect(page.locator('.itinerary-select')).toContainText('Shared river walk');
  await expect(page.getByRole('button', { name: '+ Add Activity', exact: true })).toBeDisabled();
  await page.locator('.itinerary-select').click();
  await expect(page.getByRole('button', { name: 'Edit activity', exact: true })).toHaveCount(0);
  expect(
    (
      await page.request.patch(`/api/trips/${trip}/activities/${activity}`, {
        headers,
        data: {
          title: 'Forbidden edit',
          startAt: '2099-12-01T09:00+07:00',
          endAt: '2099-12-01T10:00+07:00',
          expectedVersion: 0,
        },
      })
    ).status(),
  ).toBe(403);
});
