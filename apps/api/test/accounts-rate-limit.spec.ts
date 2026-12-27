import { it, expect } from '@jest/globals';
import { Database } from '../src/database.js';
import { migrate } from '../src/migrations.js';
import { RateLimiter } from '../src/accounts/rate-limit.js';
import { databaseDescribe, isolatedDatabase } from './db-helper.js';

databaseDescribe('PostgreSQL integration', () => {
  it('shares map quotas across instances and keeps account, IP and detail budgets separate', async () => {
    const fixture = await isolatedDatabase();
    try {
      await migrate(fixture.pool);
      const a = new RateLimiter(new Database(fixture.pool), 'map-quota-fixture-secret');
      const b = new RateLimiter(new Database(fixture.pool), 'map-quota-fixture-secret');
      const second = Number(
        (await fixture.pool.query('select extract(second from clock_timestamp()) as second'))
          .rows[0].second,
      );
      if (second > 58)
        await new Promise((resolve) => setTimeout(resolve, (60 - second) * 1000 + 25));
      const results = await Promise.allSettled(
        Array.from({ length: 21 }, (_, i) =>
          (i % 2 ? a : b).check('mapSearch', 'account:map-user'),
        ),
      );
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(20);
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
      await expect(a.check('mapDetail', 'account:map-user')).resolves.toBeUndefined();
      await expect(b.check('mapSearch', 'account:another-user')).resolves.toBeUndefined();
      await expect(a.check('mapSearchIp', 'ip:127.0.0.1')).resolves.toBeUndefined();
      const result = await fixture.pool.query(
        'select key_hash,hits from auth_rate_limits order by hits desc',
      );
      expect(result.rows[0].hits).toBe(21);
      expect(result.rows.every((row) => !String(row.key_hash).includes('map-user'))).toBe(true);
    } finally {
      await fixture.close();
    }
  });
  it('atomically shares login quota across instances, counts failures and resets only in a new window', async () => {
    const fixture = await isolatedDatabase();
    try {
      await migrate(fixture.pool);
      const a = new RateLimiter(new Database(fixture.pool), 'rate-limit-fixture-secret'),
        b = new RateLimiter(new Database(fixture.pool), 'rate-limit-fixture-secret');
      const second = Number(
        (await fixture.pool.query('select extract(second from clock_timestamp()) as second'))
          .rows[0].second,
      );
      if (second > 58)
        await new Promise((resolve) => setTimeout(resolve, (60 - second) * 1000 + 25));
      const results = await Promise.allSettled(
        Array.from({ length: 15 }, (_, i) => (i % 2 ? a : b).check('login', 'client-fixture')),
      );
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(10);
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(5);
      const error = results.find((result) => result.status === 'rejected');
      expect(error).toMatchObject({ reason: { status: 429, retryAfter: expect.any(Number) } });
      const row = (await fixture.pool.query('select * from auth_rate_limits')).rows[0];
      expect(row.key_hash).not.toContain('client-fixture');
      expect(row.hits).toBe(15);
      await fixture.pool.query('update auth_rate_limits set window_start=window_start-1');
      await a.check('login', 'client-fixture');
      expect((await fixture.pool.query('select hits from auth_rate_limits')).rows[0].hits).toBe(1);
    } finally {
      await fixture.close();
    }
  });
});
