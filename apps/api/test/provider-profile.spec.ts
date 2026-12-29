import { describe, expect, it, jest } from '@jest/globals';
import type { Database } from '../src/database.js';
import { ProviderProfileService } from '../src/providers/provider-profile.service.js';

const draft = {
  businessName: 'Lotus Tours',
  address: '12 Hue Street',
  contactEmail: 'contact@example.com',
  photoUrls: ['https://example.com/business.jpg'],
};
const profile = { ...draft, id: 'profile', ownerUserId: 'owner', status: 'DRAFT', version: 1 };

function setup(...results: unknown[][]) {
  const query = jest.fn(async (_sql: string, _params: unknown[]) => ({
    rows: results.shift() ?? [],
  }));
  const db = {
    pool: { query },
    transaction: async (callback: (client: { query: typeof query }) => Promise<unknown>) =>
      callback({ query }),
  } as unknown as Database;
  return { service: new ProviderProfileService(db), query };
}

describe('Provider onboarding', () => {
  it('scopes reads and writes to the authenticated owner', async () => {
    const { service, query } = setup([profile], [profile]);
    await expect(service.get('owner')).resolves.toEqual(profile);
    await expect(service.create('owner', draft)).resolves.toEqual(profile);
    expect(query.mock.calls.map(([, params]) => params[0])).toEqual(['owner', 'owner']);
  });

  it('rejects duplicate creation and stale edits', async () => {
    const duplicate = setup([]);
    await expect(duplicate.service.create('owner', draft)).rejects.toMatchObject({ status: 409 });
    const stale = setup([profile]);
    await expect(
      stale.service.update('owner', { ...draft, expectedVersion: 2 }),
    ).rejects.toMatchObject({ status: 409 });
    expect(stale.query).toHaveBeenCalledTimes(1);
  });

  it('submits a draft and treats a retry of its submission as idempotent', async () => {
    const pending = { ...profile, status: 'PENDING', version: 2 };
    const { service, query } = setup([profile], [pending], [pending]);
    await expect(service.submit('owner', 1)).resolves.toEqual(pending);
    await expect(service.submit('owner', 1)).resolves.toEqual(pending);
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('requires a correction before rejected content can be submitted again', async () => {
    const rejected = {
      ...profile,
      status: 'REJECTED',
      version: 3,
      lastDecisionReason: 'Correct the address',
    };
    const corrected = { ...profile, address: '14 Hue Street', version: 4 };
    const { service } = setup([rejected], [rejected], [corrected]);
    await expect(service.submit('owner', 3)).rejects.toMatchObject({ status: 409 });
    await expect(
      service.update('owner', { ...draft, address: corrected.address, expectedVersion: 3 }),
    ).resolves.toEqual(corrected);
  });
});
