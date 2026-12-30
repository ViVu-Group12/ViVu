import { createHmac } from 'node:crypto';
import type { Database } from '../database.js';
import { AccountError } from './errors.js';

const limits = {
  invitationAccept: 10,
  register: 5,
  login: 10,
  verify: 10,
  resend: 5,
  google: 10,
  reviewSummary: 5,
  reviewSummaryIp: 20,
  reviewEvidenceUpload: 10,
  reviewEvidenceUploadIp: 30,
  reviewSubmit: 10,
  reviewSubmitIp: 30,
  mapRoute: 60,
  mapRouteIp: 180,
  mapSearch: 20,
  mapDetail: 60,
  mapSearchIp: 60,
  mapDetailIp: 180,
  discoverySearchIp: 20,
  discoveryCatalogSearchIp: 60,
  discoveryDetailIp: 180,
  orderingSuggestion: 20,
  orderingSuggestionIp: 60,
} as const;
export class RateLimiter {
  constructor(
    private readonly db: Database,
    private readonly secret: string,
  ) {}
  async check(group: keyof typeof limits, client: string) {
    const key = createHmac('sha256', this.secret).update(`rate:${group}:${client}`).digest('hex');
    const result = await this.db.pool.query(
      `insert into auth_rate_limits(key_hash,window_start,hits) values($1,floor(extract(epoch from now())/60)::bigint,1)
       on conflict(key_hash) do update set window_start=excluded.window_start,
       hits=case when auth_rate_limits.window_start=excluded.window_start then auth_rate_limits.hits+1 else 1 end
       returning hits,window_start,extract(epoch from now()) as clock`,
      [key],
    );
    const row = result.rows[0];
    if (row.hits > limits[group])
      throw new AccountError(
        429,
        'RATE_LIMITED',
        'Too many requests. Please try again shortly.',
        undefined,
        Math.max(1, Math.ceil((Number(row.window_start) + 1) * 60 - Number(row.clock))),
      );
    if (row.hits === 1)
      await this.db.pool.query(
        'delete from auth_rate_limits where window_start < floor(extract(epoch from now())/60)-2',
      );
  }
}
