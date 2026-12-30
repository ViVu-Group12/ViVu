import { test, expect } from '@playwright/test';

for (const width of [1366, 390]) {
  test(`saved routes and plan at ${width}px`, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const points = [
      [105.85, 21.025],
      [105.859, 21.035],
    ];
    const days = [1, 2].map((n) => ({
      id: 'day' + n,
      itineraryVersion: 4,
      date: `2026-12-0${n}`,
      activities: points.slice(0, n === 1 ? 2 : 1).map(([lng, lat], i) => ({
        id: 'stop' + i,
        lat,
        lng,
        title: ['River walk', 'Old town'][i],
        position: i,
        note: '',
        startAt: `2026-12-0${n}T0${2 + i}:00Z`,
        endAt: `2026-12-0${n}T0${3 + i}:00Z`,
      })),
    }));
    await page.route('**/api/trips/fixture/itinerary', (route) =>
      route.fulfill({
        json: {
          id: 'fixture',
          title: 'Hanoi weekend',
          destination: 'Hanoi',
          role: 'VIEWER',
          timezone: 'Asia/Ho_Chi_Minh',
          days,
        },
      }),
    );
    await page.route('**/routes/stop0?*', (route) =>
      route.fulfill({
        json: {
          distanceMeters: route.request().url().includes('vehicle=car') ? 2325 : 1820,
          coordinates: [points[0], [105.85, 21.035], points[1]],
        },
      }),
    );
    await page.goto('/?routes');
    const pins = page.locator('.itinerary-route-marker');
    await expect(pins).toHaveCount(2);
    await expect(page.locator('.itinerary-route-label')).toHaveText('Car · 2.33 km');
    await expect(page.getByRole('region', { name: 'Road distances' })).toContainText(
      'Trip 2.33 km',
    );
    await expect(page.getByRole('button', { name: '+ Add Activity' })).toBeDisabled();
    const canvas = page.locator('.maplibregl-canvas');
    await expect(canvas).toHaveCount(1);
    const original = await canvas.elementHandle();
    await page.getByLabel('Route vehicle').selectOption('bike');
    await expect(page.locator('.itinerary-route-label')).toHaveText('Bicycle · 1.82 km');
    await expect
      .poll(async () => pins.first().evaluate((el) => el.getBoundingClientRect().x))
      .toBeGreaterThan(width > 760 ? 410 : 0);
    const badge = await page.locator('.itinerary-route-label').boundingBox();
    const controls = await page.locator('.vietnam-map-controls').boundingBox();
    expect(badge!.x + badge!.width).toBeLessThan(controls!.x);
    await page.screenshot({ path: info.outputPath('route.png'), fullPage: true });
    await page.getByRole('button', { name: /Day 2/ }).click();
    await expect(pins).toHaveCount(1);
    await expect(page.locator('.itinerary-route-label')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Road distances' })).toContainText(
      'Trip 1.82 km',
    );
    await page.getByRole('button', { name: /Day 1/ }).click();
    await expect(pins).toHaveCount(2);
    await page.getByRole('button', { name: 'Find places on map' }).click();
    await expect(pins).toHaveCount(0);
    await page.getByRole('button', { name: 'Back to day plan' }).click();
    await expect(pins).toHaveCount(2);
    expect(await original?.evaluate((el) => el.isConnected)).toBe(true);
    expect(errors).toEqual([]);
  });
}
