import { expect, test } from '@playwright/test';

test.describe('pending approved discovery access requirements', () => {
  test.beforeEach(() => {
    test.fixme(true, 'Spec-only update. Enable these acceptance cases with the implementation.');
  });

  test('rejects anonymous discovery and catalog API reads', async ({ request, baseURL }) => {
    const headers = { Origin: baseURL!, 'X-Vivu-Request': '1' };
    const response = await request.post('/api/discovery/search', {
      headers,
      data: { mode: 'manual', confirmedFilters: { region: 'Đà Nẵng' } },
    });
    expect(response.status()).toBe(401);
    for (const path of ['/records', '/regions', '/missing', '/missing/contacts']) {
      expect((await request.get('/api/v1/discovery' + path)).status()).toBe(401);
    }
  });

  test('removes the standalone guest catalog entry', async ({ page, request }) => {
    expect((await request.get('/discover')).status()).toBe(404);
    await page.goto('/login');
    await expect(page.getByRole('link', { name: 'Browse places as a guest' })).toHaveCount(0);
  });
});
