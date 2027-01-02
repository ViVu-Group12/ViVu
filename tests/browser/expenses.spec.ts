import { test, expect } from '@playwright/test';
import { randomUUID, createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Pool } from 'pg';

const origin = 'http://127.0.0.1:5174';
const headers = { Origin: origin, 'Content-Type': 'application/json', 'X-Vivu-Request': '1' };

function browserPool() {
  const url = process.env.BROWSER_DATABASE_URL;
  if (
    !url ||
    !['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname) ||
    !new URL(url).pathname.endsWith('_browser')
  ) {
    throw new Error('Unsafe browser fixture database');
  }
  return new Pool({ connectionString: url });
}

test.beforeEach(async () => {
  const pool = browserPool();
  try {
    await pool.query('delete from auth_rate_limits');
  } finally {
    await pool.end();
  }
});

async function registerAndLogin(page: import('@playwright/test').Page, displayName: string) {
  const email = `expenses-${randomUUID()}@example.com`;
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
        data: { email, displayName, password },
      })
    ).status(),
  ).toBe(201);
  expect(
    (
      await page.request.post('/api/v1/auth/login', { headers, data: { email, password } })
    ).status(),
  ).toBe(200);
  return (await (await page.request.get('/api/v1/me')).json()) as { id: string };
}

test('US015 & US016 Owner sets/clears budget, records/edits/deletes shared expenses, and checks exact VND balances', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const me = await registerAndLogin(page, 'Expense Owner');

  // Create a trip and add an active companion member so equal splitting has 2 participants
  const createRes = await page.request.post('/api/trips', {
    headers,
    data: {
      title: 'Hoi An Food Crawl',
      destination: 'Hoi An',
      startDate: '2099-12-01',
      endDate: '2099-12-03',
      timezone: 'Asia/Ho_Chi_Minh',
    },
  });
  expect(createRes.status()).toBe(201);
  const trip = (await createRes.json()) as { id: string };

  const companionUserId = randomUUID();
  const pool = browserPool();
  try {
    await pool.query('insert into users(id, email, display_name) values($1, $2, $3)', [
      companionUserId,
      `${companionUserId}@example.com`,
      'Minh Companion',
    ]);
    await pool.query(
      "insert into trip_members(trip_id, user_id, role, active) values($1, $2, 'EDITOR', true)",
      [trip.id, companionUserId],
    );
    // Confirm owner membership exists
    const members = await pool.query('select user_id from trip_members where trip_id = $1', [
      trip.id,
    ]);
    expect(members.rows.map((r) => r.user_id)).toContain(me.id);
  } finally {
    await pool.end();
  }

  await page.goto(`/#trip/${trip.id}`);
  await expect(page.getByRole('button', { name: 'Expenses', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Group', exact: true })).toHaveCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: 'Manage Group', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#group/${trip.id}$`));

  const groupPanel = page.getByRole('region', { name: 'Trip group and permissions' });
  const panel = page.getByRole('region', { name: 'Trip budget and shared expenses' });
  await expect(groupPanel).toBeVisible();
  await expect(panel).toBeVisible();
  await expect(page.locator('.collab-drawer, .expenses-panel')).toHaveCount(0);
  const [groupBox, expensesBox] = await Promise.all([
    groupPanel.boundingBox(),
    panel.boundingBox(),
  ]);
  expect(groupBox && expensesBox && groupBox.x + groupBox.width <= expensesBox.x).toBe(true);
  await expect(panel.getByText('Not set', { exact: true })).toBeVisible();

  // Set trip budget to 50000 VND and confirm it survives a full page reload (Group & Expenses page)
  await panel.getByLabel('Trip budget (VND)').fill('50000');
  await panel.getByRole('button', { name: 'Save budget', exact: true }).click();
  await expect(panel.getByText('Trip budget updated.')).toBeVisible();
  await expect(panel.getByText('50.000 VND').first()).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/#group/${trip.id}$`));
  await expect(panel.getByLabel('Trip budget (VND)')).toHaveValue('50000');

  // Record a 100001 VND expense split equally across both members (50001 + 50000)
  await panel.getByLabel('Description').fill('Cao lau dinner');
  await panel.getByLabel('Amount (VND)').fill('100001');
  await panel.getByRole('button', { name: 'Add expense', exact: true }).click();
  await expect(panel.getByText('Expense recorded.')).toBeVisible();
  await expect(panel.getByText('Over budget by 50.001 VND')).toBeVisible();
  await expect(panel.getByText(/Still to contribute: 50\.00[01] VND/)).toBeVisible();
  await expect(panel.getByText('Cao lau dinner', { exact: true })).toBeVisible();

  // Edit the expense and verify updated description & balances
  await panel.getByRole('button', { name: 'Edit Cao lau dinner', exact: true }).click();
  await panel.getByLabel('Description').fill('Hoi An lantern dinner');
  await panel.getByLabel('Amount (VND)').fill('100000');
  await panel.getByRole('button', { name: 'Save expense', exact: true }).click();
  await expect(panel.getByText('Expense updated.')).toBeVisible();
  await expect(panel.getByText('Hoi An lantern dinner', { exact: true })).toBeVisible();
  await expect(panel.getByText('Over budget by 50.000 VND')).toBeVisible();
  await expect(panel.getByText('Still to contribute: 50.000 VND')).toBeVisible();

  // Clear budget back to null and verify over-budget banner clears
  await panel.getByRole('button', { name: 'Clear budget', exact: true }).click();
  await expect(panel.getByText('Trip budget cleared.')).toBeVisible();
  await expect(panel.getByText('Not set', { exact: true })).toBeVisible();
  await expect(panel.getByText('No limit set', { exact: true })).toBeVisible();
  await expect(panel.getByText(/Over budget/)).toHaveCount(0);

  // Delete expense and verify history & spent total clear
  page.once('dialog', (dialog) => dialog.accept());
  await panel.getByRole('button', { name: 'Delete Hoi An lantern dinner', exact: true }).click();
  await expect(panel.getByText('Expense deleted.')).toBeVisible();
  await expect(panel.getByText('No expenses recorded yet.')).toBeVisible();
});

test('US015-AC04..07 Viewer records payments and Editor and Owner confirm targeted deletions', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const viewer = await registerAndLogin(page, 'Expense Viewer');

  const ownerPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const { id: ownerId } = await registerAndLogin(ownerPage, 'Shared Owner');
  const tripId = randomUUID();
  const mOwner = randomUUID();
  const mViewer = randomUUID();
  const expenseId = randomUUID();
  const pool = browserPool();
  try {
    await pool.query(
      "insert into trips(id, owner_id, title, destination, start_date, end_date, timezone, budget_vnd) values($1, $2, 'Shared Budget Trip', 'Da Nang', '2099-12-01', '2099-12-02', 'Asia/Ho_Chi_Minh', 200000)",
      [tripId, ownerId],
    );
    await pool.query(
      "insert into trip_days(trip_id, date) values($1, '2099-12-01'), ($1, '2099-12-02')",
      [tripId],
    );
    await pool.query(
      "insert into trip_members(id, trip_id, user_id, role, active) values($1, $2, $3, 'OWNER', true), ($4, $2, $5, 'VIEWER', true)",
      [mOwner, tripId, ownerId, mViewer, viewer.id],
    );
    await pool.query(
      "insert into expenses(id, trip_id, payer_member_id, amount_vnd, description, incurred_on) values($1, $2, $3, 100000, 'Shared seafood', '2099-12-01')",
      [expenseId, tripId, mOwner],
    );
    await pool.query(
      'insert into expense_shares(trip_id, expense_id, member_id, amount_vnd) values($1, $2, $3, 50000), ($1, $2, $4, 50000)',
      [tripId, expenseId, mOwner, mViewer],
    );
  } finally {
    await pool.end();
  }

  await page.goto(`/#trip/${tripId}`);
  await expect(page.getByRole('button', { name: 'Group', exact: true })).toHaveCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: 'Manage Group', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#group/${tripId}$`));

  const panel = page.getByRole('region', { name: 'Trip budget and shared expenses' });
  await expect(panel).toBeVisible();
  await expect(
    page.getByRole('note').getByText(/Only the Trip Owner can manage the budget, invitations/),
  ).toBeVisible();
  await expect(page.getByRole('note')).toContainText('record, edit and delete expenses you paid');
  await expect(panel.getByText('200.000 VND')).toBeVisible();
  await expect(panel.getByText('Shared seafood', { exact: true })).toBeVisible();
  await expect(panel.getByText('Still to contribute: 50.000 VND')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Save budget' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Add expense' })).toBeEnabled();
  await expect(panel.getByRole('button', { name: 'Edit Shared seafood' })).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Delete Shared seafood' })).toHaveCount(0);

  // Budget changes and client-supplied payers are forbidden.
  const budgetPatch = await page.request.patch(`/api/v1/trips/${tripId}/budget`, {
    headers,
    data: { budget: '999999', expectedVersion: 0 },
  });
  expect(budgetPatch.status()).toBe(403);
  expect(await budgetPatch.json()).toMatchObject({ code: 'OWNER_ONLY_FINANCIAL_WRITE' });

  const expensePost = await page.request.post(`/api/v1/trips/${tripId}/expenses`, {
    headers,
    data: {
      amount: '50000',
      description: 'Unauthorized spend',
      payerMemberId: mViewer,
      participantMemberIds: [mOwner, mViewer],
      incurredOn: '2099-12-01',
    },
  });
  expect(expensePost.status()).toBe(400);
  await expect(panel.getByLabel('Paid by', { exact: true })).not.toBeEditable();
  await panel.getByLabel('Description').fill('Viewer taxi');
  await panel.getByLabel('Amount (VND)').fill('42000');
  await panel.getByRole('button', { name: 'Add expense' }).click();
  await expect(panel.getByRole('button', { name: 'Edit Viewer taxi' })).toBeVisible();
  const remove = panel.getByRole('button', { name: 'Delete Viewer taxi' });
  page.once('dialog', (d) => d.dismiss());
  await remove.click();
  await expect(remove).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await remove.click();
  await expect(remove).toHaveCount(0);

  await panel.getByLabel('Description').fill('Viewer lunch');
  await panel.getByLabel('Amount (VND)').fill('30000');
  await panel.getByRole('button', { name: 'Add expense' }).click();
  await expect(panel.getByText('Viewer lunch', { exact: true })).toBeVisible();

  const roles = browserPool();
  try {
    await roles.query("update trip_members set role='EDITOR' where trip_id=$1 and id=$2", [
      tripId,
      mViewer,
    ]);
  } finally {
    await roles.end();
  }
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/#group/${tripId}$`));
  await expect(page.getByRole('note')).toContainText('edit the itinerary and delete other members');
  const deleteOther = panel.getByRole('button', { name: 'Delete Shared seafood' });
  await expect(deleteOther).toBeVisible();
  await expect(panel.getByRole('button', { name: 'Edit Shared seafood' })).toHaveCount(0);
  const deleted: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'DELETE') deleted.push(new URL(request.url()).pathname);
  });
  page.once('dialog', (d) => d.dismiss());
  await deleteOther.click();
  expect(deleted).toEqual([]);
  await expect(deleteOther).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await deleteOther.click();
  await expect(panel.getByText('Shared seafood', { exact: true })).toHaveCount(0);
  await expect(panel.getByText('Viewer lunch', { exact: true })).toBeVisible();
  expect(deleted).toEqual([`/api/v1/trips/${tripId}/expenses/${expenseId}`]);

  await ownerPage.goto('/');
  await ownerPage.getByRole('button', { name: 'Manage Group', exact: true }).click();
  await expect(ownerPage).toHaveURL(new RegExp(`/#group/${tripId}$`));
  const ownerPanel = ownerPage.getByRole('region', {
    name: 'Trip budget and shared expenses',
  });
  const deleteLunch = ownerPanel.getByRole('button', { name: 'Delete Viewer lunch' });
  await expect(deleteLunch).toBeVisible();
  await expect(ownerPanel.getByRole('button', { name: 'Edit Viewer lunch' })).toHaveCount(0);
  ownerPage.once('dialog', (dialog) => dialog.accept());
  await deleteLunch.click();
  await expect(ownerPanel.getByText('No expenses recorded yet.')).toBeVisible();
  await ownerPage.close();
});
