import { test, expect } from '@playwright/test';
import { randomUUID, createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { Pool } from 'pg';

const root = process.cwd(),
  password = 'Travel Safely!2026';
const local = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {};
const database = process.env.BROWSER_DATABASE_URL || local.BROWSER_DATABASE_URL;
test.beforeEach(async () => {
  if (
    !database ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(database).hostname) ||
    !new URL(database).pathname.endsWith('_browser')
  )
    throw new Error('Unsafe browser database');
  const pool = new Pool({ connectionString: database });
  try {
    await pool.query('delete from auth_rate_limits');
  } finally {
    await pool.end();
  }
});
async function preview(email: string) {
  const prefix = createHash('sha256').update(email).digest('hex'),
    folder = resolve(root, '.local/account-rebuild/mail');
  const files = (await readdir(folder)).filter((name) => name.startsWith(prefix)).sort();
  return JSON.parse(await readFile(resolve(folder, files.at(-1)!), 'utf8')).code as string;
}
test('US001/US002 register, verify, login, create Trip, reload and revoke session', async ({
  page,
  context,
}) => {
  const email = `browser-${randomUUID()}@example.com`;
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign Up', exact: true }).first().click();
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await expect(page.getByText('Development email preview')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.getByLabel('Verification code').fill(await preview(email));
  await page.getByRole('button', { name: 'Verify email', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.screenshot({ path: 'test-results/account-credentials-desktop.png', fullPage: true });
  const proof = (await context.cookies()).find((cookie) => cookie.name === 'vivu.signup');
  expect(proof?.httpOnly).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain('vivu.signup');
  await page.getByLabel('Display name').fill('Browser Traveler');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My Trips', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Profile & settings', exact: true }).click();
  await page.getByRole('button', { name: 'Edit display name', exact: true }).click();
  await page.getByLabel('Display name', { exact: true }).fill('Updated Traveler');
  await page.getByRole('button', { name: 'Save name', exact: true }).click();
  await expect(page.locator('.planner-user-name')).toHaveText('Updated Traveler');
  await page.reload();
  await expect(page.locator('.planner-user-name')).toHaveText('Updated Traveler');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Edit display name' }).click();
  await expect(page.getByLabel('Display name', { exact: true })).toHaveValue('Updated Traveler');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/account-profile-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.setViewportSize({ width: 700, height: 900 });
  await expect(page.getByRole('heading', { name: 'Account & Travel Preferences' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1280, height: 720 });
  const session = (await context.cookies()).find((cookie) => cookie.name === 'vivu.sid');
  expect(session?.httpOnly).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toContain('vivu.sid');
  await page.getByRole('button', { name: 'View My Trips (0)' }).click();
  await page.getByRole('button', { name: '+ Plan New Trip', exact: true }).click();
  await page.getByLabel('Group name', { exact: true }).fill('A few days in Hue');
  await page.getByLabel('Destination', { exact: true }).fill('Hue');
  await page.getByLabel('Start date').fill('2099-12-01');
  await page.getByLabel('End date').fill('2099-12-02');
  await page.getByRole('button', { name: 'Create Group', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'A few days in Hue' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'My Trips', exact: true })).toBeVisible();
  await page.route('**/api/v1/auth/logout', (route) => route.abort());
  await page.getByRole('button', { name: 'Account menu', exact: true }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('connect');
  await expect(page.getByRole('heading', { name: 'My Trips', exact: true })).toBeVisible();
  await page.unroute('**/api/v1/auth/logout');
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  expect((await page.request.get('/api/v1/me')).status()).toBe(401);
  await page.getByRole('button', { name: 'Sign Up', exact: true }).click();
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('already registered');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toHaveCount(0);
  await expect(page.getByLabel('Email address', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await page.screenshot({ path: 'test-results/account-existing-email.png', fullPage: true });
});
test('US001/US002 desktop account screens remain readable at the design size', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.screenshot({ path: 'test-results/account-login-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Sign Up', exact: true }).first().click();
  await page.screenshot({ path: 'test-results/account-register-desktop.png', fullPage: true });
  await page.locator('.auth-card').getByRole('button', { name: 'Sign In', exact: true }).click();
  await page.getByRole('button', { name: 'Verify an email' }).click();
  await page.screenshot({ path: 'test-results/account-verification-desktop.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('US001/US002 shows field/network/login errors and disables unconfigured Google', async ({
  page,
}) => {
  await page.goto('/register');
  const email = `fields-${randomUUID()}@example.com`;
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await page.getByLabel('Verification code').fill(await preview(email));
  await page.getByRole('button', { name: 'Verify email', exact: true }).click();
  await page.getByLabel('Display name').fill('ab');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByText('Use 3–30 characters.', { exact: true })).toBeVisible();
  await page.locator('.auth-utility').getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeDisabled();
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.route('**/api/v1/auth/login', (route) => route.abort());
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('connect');
  await page.unroute('**/api/v1/auth/login');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect');
});
test('US001/US002 mobile keyboard flow and fixed Google callback errors', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?google_error=cancelled');
  await expect(page.getByRole('alert')).toContainText('cancelled');
  await page.getByLabel('Email address', { exact: true }).focus();
  await page.keyboard.type('keyboard@example.com');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/account-mobile.png', fullPage: true });
});
test('US001/US002 denies development and built-server private-file requests', async ({
  request,
}) => {
  for (const path of [
    '/.env',
    '/.env.rebuild',
    '/.local/account-rebuild/pg-password',
    `/@fs/${root.replaceAll('\\', '/')}/.env.rebuild`,
  ]) {
    expect([403, 404]).toContain((await request.get(path)).status());
  }
  expect([403, 404]).toContain((await request.get('http://127.0.0.1:3001/.env.rebuild')).status());
});

test('unknown Google callback keys render safely', async ({ page }) => {
  for (const key of ['constructor', 'toString', '__proto__']) {
    await page.goto(`/?google_error=${key}`);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  }
});
test('signup suppresses duplicate submits and recovers replaced/failed deliveries through resend', async ({
  page,
}) => {
  await page.clock.install();
  await page.goto('/register');
  await page.getByLabel('Email address', { exact: true }).fill('recovery@example.com');
  let starts = 0,
    release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/v1/auth/registration/start', async (route) => {
    starts++;
    await gate;
    await route.fulfill({
      status: 409,
      json: { code: 'VERIFICATION_REPLACED', message: 'Use the newest code.' },
    });
  });
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Please wait…' })).toBeDisabled();
  await page.locator('form').evaluate((form) => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  release();
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  expect(starts).toBe(1);
  await page.clock.runFor(61000);
  let resends = 0;
  await page.route('**/api/v1/auth/verification/resend', async (route) => {
    resends++;
    await route.fulfill({
      status: 503,
      json: { code: 'EMAIL_DELIVERY_FAILED', message: 'No account was created; try resend.' },
    });
  });
  await page.getByRole('button', { name: 'Resend code', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('No account was created');
  await page.clock.runFor(61000);
  await page.unroute('**/api/v1/auth/verification/resend');
  await page.route('**/api/v1/auth/verification/resend', (route) =>
    route.fulfill({ status: 200, json: { message: 'Code requested.' } }),
  );
  await page.getByRole('button', { name: 'Resend code', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('new code');
  expect(resends).toBe(1);
});

test('verification recovery accepts an email from the login screen', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Verify an email' }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByLabel('Email address', { exact: true })).toBeEditable();
});

test('code entry locks the requested email and starts empty without a placeholder', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/registration/start', (route) =>
    route.fulfill({ json: { message: 'Code requested.' } }),
  );
  await page.goto('/register');
  await page.getByLabel('Email address', { exact: true }).fill('chosen@example.com');
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByLabel('Email address', { exact: true })).not.toBeEditable();
  await expect(page.getByLabel('Email address', { exact: true })).toHaveValue('chosen@example.com');
  await expect(page.getByLabel('Verification code')).toHaveValue('');
  await expect(page.getByLabel('Verification code')).not.toHaveAttribute('placeholder');
  await page.getByRole('button', { name: '← Change email', exact: true }).click();
  await expect(page.getByLabel('Email address', { exact: true })).toBeEditable();
  await page.getByLabel('Email address', { exact: true }).fill('replacement@example.com');
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await expect(page.getByLabel('Email address', { exact: true })).toHaveValue(
    'replacement@example.com',
  );
  await expect(page.getByLabel('Email address', { exact: true })).not.toBeEditable();
});

test('an account created during signup exits a stale verification screen', async ({ page }) => {
  await page.route('**/api/v1/auth/registration/start', (route) =>
    route.fulfill({ json: { message: 'Code requested.' } }),
  );
  await page.route('**/api/v1/auth/verify-email', (route) =>
    route.fulfill({
      status: 409,
      json: {
        code: 'EMAIL_EXISTS',
        message: 'This email is already registered. Sign in instead.',
        fieldErrors: { email: 'Use another email or sign in.' },
      },
    }),
  );
  await page.goto('/register');
  await page.getByLabel('Email address', { exact: true }).fill('existing@example.com');
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  await page.getByLabel('Verification code').fill('123456');
  await page.getByRole('button', { name: 'Verify email', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('already registered');
  await expect(page.getByLabel('Verification code')).toHaveCount(0);
  await page.locator('.auth-utility').getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByLabel('Email address', { exact: true })).toHaveValue(
    'existing@example.com',
  );
});

test('a rejected domain on resend returns to editable email entry', async ({ page }) => {
  await page.clock.install();
  await page.route('**/api/v1/auth/registration/start', (route) =>
    route.fulfill({ json: { message: 'Code requested.' } }),
  );
  await page.route('**/api/v1/auth/verification/resend', (route) =>
    route.fulfill({
      status: 400,
      json: {
        code: 'EMAIL_DOMAIN_INVALID',
        message: 'This email domain cannot receive mail.',
        fieldErrors: { email: 'Check your email domain.' },
      },
    }),
  );
  await page.goto('/register');
  await page.getByLabel('Email address', { exact: true }).fill('person@example.com');
  await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
  // The signup response starts the countdown; wait for it before advancing time.
  await expect(page.getByRole('heading', { name: 'Check your inbox' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Resend in 60s', exact: true })).toBeDisabled();
  await page.clock.runFor(61000);
  await page.getByRole('button', { name: 'Resend code', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByLabel('Email address', { exact: true })).toBeEditable();
  await expect(page.getByRole('alert')).toContainText('cannot receive mail');
  await expect(page.getByLabel('Verification code')).toHaveCount(0);
});

for (const code of ['EMAIL_DOMAIN_INVALID', 'EMAIL_DOMAIN_UNAVAILABLE']) {
  test(`signup stays on email entry after ${code}`, async ({ page }) => {
    await page.route('**/api/v1/auth/registration/start', (route) =>
      route.fulfill({
        status: code === 'EMAIL_DOMAIN_INVALID' ? 400 : 503,
        json: { code, message: 'Check your email domain or try again.' },
      }),
    );
    await page.goto('/register');
    await page.getByLabel('Email address', { exact: true }).fill('person@example.com');
    await page.getByRole('button', { name: 'Send verification code', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('email domain');
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await expect(page.getByLabel('Verification code')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Send verification code', exact: true }),
    ).toBeEnabled();
  });
}
