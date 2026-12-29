import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';

test('search, selection and explicit draft work locally without credentials or external requests', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => { if (!request.url().startsWith('http://127.0.0.1:5180/')) external.push(request.url()); });
  await page.goto('/');
  await expect(page.getByLabel('Interactive Vietnam map')).toHaveAttribute('aria-busy', 'false');
  await expect(page.locator('.vietnam-poi-results li')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Restaurant', exact: true })).toBeDisabled();
  await page.getByRole('searchbox', { name: 'Search Vietnam places' }).fill('cafe');
  await expect(page.locator('.vietnam-poi-results li')).toHaveCount(1);
  await page.getByRole('button', { name: 'Show Demo Hanoi Cafe on map', exact: true }).last().click();
  await expect(page.getByRole('complementary', { name: 'Review selection' })).toContainText('Demo Hanoi Cafe');
  await expect(page.locator('.vietnam-place-marker')).toHaveCount(1);
  await page.getByRole('button', { name: 'Add to Trip', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Demo activity draft' })).toContainText('No activity has been saved');
  await page.getByRole('button', { name: 'Close draft' }).click();
  expect(external).toEqual([]);
});

test('local search exposes empty and failure states without live services', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.vietnam-poi-results li')).toHaveCount(3);
  await page.getByRole('searchbox', { name: 'Search Vietnam places' }).fill('no-match');
  await expect(page.getByText('No matching places. Try another name or area.')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search Vietnam places' }).fill('error');
  await expect(page.getByText('Place search is unavailable. Please try again.')).toBeVisible();
});

test('review server blocks private workspace files', async ({ request }) => {
  const repository = resolve(__dirname, '../../..').replaceAll('\\', '/');
  for (const path of ['.env', '.git/config', '.local/private-review-check']) {
    expect([403, 404]).toContain((await request.get(`/@fs/${repository}/${path}`)).status());
  }
});
