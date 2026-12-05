import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import {
  adminApi,
  budgetApi,
  collaborationApi,
  formatVnd,
  providerApi,
  resolveWorkspaceAccess,
  reviewsApi,
} from '../src/sprint3/api';
import type { User } from '../src/api';

function stubSignedIn(user: User) {
  const fetcher = vi.fn(async (input: unknown) => {
    const url = String(input);
    if (url.endsWith('/v1/me')) return new Response(JSON.stringify(user));
    if (url.includes('/trips')) return new Response(JSON.stringify({ items: [] }));
    return new Response(JSON.stringify({}));
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

describe('Sprint 3 workspace navigation', () => {
  it('hides Admin navigation for Traveler accounts and allows switching to Provider onboarding', async () => {
    stubSignedIn({
      id: 'user-1',
      email: 'traveler@example.com',
      displayName: 'Minh Anh',
      role: 'TRAVELER',
    });
    render(<App />);
    const nav = await screen.findByRole('navigation', { name: 'Workspace navigation' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trips' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Reviews' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Provider' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Admin' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Provider' }));
    expect(screen.getByRole('heading', { name: 'Provider Workspace' })).toBeInTheDocument();
  });

  it('shows Admin navigation for Admin accounts and renders Admin dashboard shell', async () => {
    stubSignedIn({
      id: 'admin-1',
      email: 'admin@example.com',
      displayName: 'Admin User',
      role: 'ADMIN',
    });
    render(<App />);
    const adminButton = await screen.findByRole('button', { name: 'Admin' });
    expect(screen.getByText('admin@example.com · Admin')).toBeInTheDocument();
    fireEvent.click(adminButton);
    expect(
      screen.getByRole('heading', { name: 'Admin Approval & Moderation Dashboard' }),
    ).toBeInTheDocument();
  });

  it('displays Provider role label for approved Provider accounts without Admin access', async () => {
    stubSignedIn({
      id: 'prov-1',
      email: 'provider@example.com',
      displayName: 'Bep Nha',
      role: 'PROVIDER',
    });
    render(<App />);
    expect(await screen.findByText('provider@example.com · Provider')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Admin' })).not.toBeInTheDocument();
  });
});

describe('Sprint 3 API client and helpers', () => {
  it('derives workspace access from server capabilities when provided', () => {
    const access = resolveWorkspaceAccess({
      id: 'u-1',
      email: 'u@example.com',
      displayName: 'User',
      role: 'TRAVELER',
      capabilities: {
        canManageTrips: true,
        canAccessProviderWorkspace: false,
        canAccessAdminDashboard: false,
      },
    });
    expect(access).toEqual({ trips: true, reviews: true, provider: false, admin: false });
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

  it('formats integer VND amounts consistently', () => {
    expect(formatVnd('900000')).toMatch(/900[.,]000 VND/);
  });
});
