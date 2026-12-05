import { describe, expect, it, vi } from 'vitest';
import {
  adminApi,
  budgetApi,
  collaborationApi,
  formatRoleLabel,
  formatVnd,
  providerApi,
  resolveWorkspaceAccess,
  reviewsApi,
} from '../src/sprint3/api';

describe('Sprint 3 API client and helpers', () => {
  it('derives workspace access from role and server capabilities', () => {
    expect(
      resolveWorkspaceAccess({
        id: 'u-1',
        email: 'traveler@example.com',
        displayName: 'Traveler',
        role: 'TRAVELER',
      }),
    ).toEqual({ trips: true, reviews: true, provider: true, admin: false });

    expect(
      resolveWorkspaceAccess({
        id: 'a-1',
        email: 'admin@example.com',
        displayName: 'Admin',
        role: 'ADMIN',
      }),
    ).toEqual({ trips: true, reviews: true, provider: true, admin: true });

    expect(
      resolveWorkspaceAccess({
        id: 'u-2',
        email: 'u@example.com',
        displayName: 'User',
        role: 'TRAVELER',
        capabilities: {
          canManageTrips: true,
          canAccessProviderWorkspace: false,
          canAccessAdminDashboard: false,
        },
      }),
    ).toEqual({ trips: true, reviews: true, provider: false, admin: false });
  });

  it('formats role labels and VND amounts consistently', () => {
    expect(formatRoleLabel('TRAVELER')).toBe('Traveler');
    expect(formatRoleLabel('PROVIDER')).toBe('Provider');
    expect(formatRoleLabel('ADMIN')).toBe('Admin');
    expect(formatVnd('900000')).toMatch(/900[.,]000 VND/);
  });

  it('calls contract paths with X-Vivu-Request header on mutations', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ ok: true })));
    vi.stubGlobal('fetch', fetcher);

    await collaborationApi.createInvitation('trip-1', { email: 'a@b.com', role: 'EDITOR' });
    await budgetApi.updateBudget('trip-1', { budget: '5000000' });
    await reviewsApi.getSummary('rec-1');
    await providerApi.submitProfile({ expectedVersion: 1 });
    await adminApi.decideProvider('prof-1', { expectedVersion: 1, action: 'APPROVE' });

    expect(fetcher).toHaveBeenNthCalledWith(
      1,
      '/api/v1/trips/trip-1/invitations',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
      }),
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      '/api/v1/trips/trip-1/budget',
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({ 'X-Vivu-Request': '1' }),
      }),
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      3,
      '/api/v1/discovery/rec-1/review-summary',
      expect.any(Object),
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      4,
      '/api/providers/profile/submission',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      5,
      '/api/admin/providers/prof-1/decisions',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
