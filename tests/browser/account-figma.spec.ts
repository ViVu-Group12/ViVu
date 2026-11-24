import { test, expect } from '@playwright/test';

for (const screen of [
  { path: '/login', width: 452, x: 804, y: 202 },
  { path: '/register', width: 476, x: 792, y: 167 },
]) {
  test(`Figma account geometry and original assets at ${screen.path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.route('**/api/v1/auth/options', (route) =>
      route.fulfill({ json: { googleEnabled: true, emailPreview: false } }),
    );
    await page.goto(screen.path);
    await expect(page.locator('.account-form-wrap')).toBeVisible();
    const card = (await page.locator('.account-form-wrap').boundingBox())!;
    expect(card.width).toBeCloseTo(screen.width, 0);
    expect(card.x).toBeCloseTo(screen.x, 0);
    expect(card.y).toBeCloseTo(screen.y, 0);
    const brand = (await page.locator('.brand-panel').boundingBox())!;
    expect(brand.width).toBeCloseTo(620, 0);
    const heading = await page.locator('h1').evaluate((e) => ({
      size: getComputedStyle(e).fontSize,
      weight: getComputedStyle(e).fontWeight,
    }));
    expect(heading).toEqual({ size: '30px', weight: '700' });
    const google = (await page.locator('.google-button').boundingBox())!,
      email = (await page.getByLabel('Email address', { exact: true }).boundingBox())!;
    expect(google.y).toBeLessThan(email.y);
    const assets = await page.locator('.auth-page img').evaluateAll((images) =>
      images.map((image) => {
        const img = image as HTMLImageElement;
        return {
          name: new URL(img.currentSrc).pathname.split('/').pop()!,
          loaded: img.complete && img.naturalWidth > 0,
          width: img.getBoundingClientRect().width,
          height: img.getBoundingClientRect().height,
        };
      }),
    );
    expect(assets.length).toBeGreaterThan(4);
    expect(assets.every((asset) => asset.loaded && asset.width > 0 && asset.height > 0)).toBe(true);
    const nativeSizes: Record<string, number> = {
      'logo-mark.svg': 28,
      'star.svg': 13,
      'globe.svg': 16,
      'google.svg': 16,
      'eye.svg': 17,
      'check.svg': 11,
      'arrow-right.svg': 15,
      'highlight-check.svg': 11,
    };
    for (const asset of assets)
      if (nativeSizes[asset.name]) {
        expect(asset.width).toBe(nativeSizes[asset.name]);
        expect(asset.height).toBe(nativeSizes[asset.name]);
      }
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({
      path: `test-results/figma-${screen.path.slice(1)}-desktop.png`,
      fullPage: true,
    });
  });
}

test('email-first signup remains usable on a short phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.route('**/api/v1/auth/registration/start', (route) =>
    route.fulfill({ json: { message: 'Code requested.' } }),
  );
  await page.route('**/api/v1/auth/verify-email', (route) =>
    route.fulfill({ json: { verified: true } }),
  );
  await page.goto('/register');
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  await page.getByLabel('Email address', { exact: true }).fill('mobile-layout@example.com');
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Verify email', exact: true }).click();
  await page.getByLabel('Display name').fill('Mobile Traveler');
  await page.getByLabel('Password', { exact: true }).fill('Travel Safely!2026');
  await expect(page.getByText('Meets requirements', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create Account', exact: true })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/figma-signup-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1100, height: 640 });
  await page.goto('/login');
  await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
