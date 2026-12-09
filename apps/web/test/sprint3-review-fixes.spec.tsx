import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { PlannerHeader } from '../src/trips/PlannerHeader';
import { FeatureProvider } from '../src/trips/FeatureNotice';
import { Profile } from '../src/trips/Profile';
import { AdminDashboard } from '../src/sprint3/admin/AdminDashboard';
import { TripCollaborationBudget } from '../src/sprint3/collaboration/TripCollaborationBudget';
import { fixtureProviderProfile } from '../src/sprint3/fixtures';
import type { ProviderProfile } from '../src/sprint3/types';
import type { User } from '../src/api';

const adminUser: User = {
  id: 'admin-1',
  email: 'admin@vivu.local',
  displayName: 'Admin User',
  role: 'ADMIN',
  capabilities: {
    canManageTrips: true,
    canAccessProviderWorkspace: true,
    canAccessAdminDashboard: true,
  },
};

describe('PR #65 review fixes', () => {
  it('switches navigation EN/VI, removes standalone Provider tab, and renames Admin to Management', () => {
    render(
      <I18nProvider initialLanguage="en">
        <FeatureProvider>
          <PlannerHeader
            user={adminUser}
            activePage="trips"
            onPlanner={vi.fn()}
            onOpen={vi.fn()}
            onNavigate={vi.fn()}
          />
        </FeatureProvider>
      </I18nProvider>,
    );

    expect(screen.queryByRole('button', { name: 'Provider' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Management' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Explore' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Language: English' }));
    expect(screen.getByRole('button', { name: 'Quản lý' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Khám phá' })).toBeInTheDocument();
  });

  it('supports group itinerary proposals with 1 approval per member and owner-only Add to itinerary', () => {
    const trip = {
      id: 'trip-prop-1',
      title: 'Hoi An Trip',
      destination: 'Hoi An',
      role: 'EDITOR',
      budget: '2000000',
    };

    const { rerender } = render(
      <I18nProvider initialLanguage="en">
        <TripCollaborationBudget trip={trip} currentUserRole="EDITOR" onBack={vi.fn()} />
      </I18nProvider>,
    );

    fireEvent.change(screen.getByLabelText('Proposed place *'), {
      target: { value: 'An Bang Beach' },
    });
    fireEvent.change(screen.getByLabelText('Optional date'), {
      target: { value: '2026-12-12' },
    });
    fireEvent.change(screen.getByLabelText('Note (optional)'), {
      target: { value: 'Sunset walk' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit proposal' }));

    expect(screen.getByText('An Bang Beach')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add to itinerary' })).not.toBeInTheDocument();

    const approveButtons = screen.getAllByRole('button', { name: 'Approve' });
    fireEvent.click(approveButtons[0]);
    expect(screen.getAllByRole('button', { name: 'Approved' })[0]).toBeDisabled();
    expect(
      screen.getByText(
        /Recorded your approval\. Approvals alone do not modify the shared itinerary/,
      ),
    ).toBeInTheDocument();

    rerender(
      <I18nProvider initialLanguage="en">
        <TripCollaborationBudget trip={trip} currentUserRole="OWNER" onBack={vi.fn()} />
      </I18nProvider>,
    );

    const addButtons = screen.getAllByRole('button', { name: 'Add to itinerary' });
    fireEvent.click(addButtons[0]);
    expect(screen.getByText(/Added ".*" to the shared itinerary/)).toBeInTheDocument();
  });

  it('prevents false save confirmations for proposals in live API mode', () => {
    render(
      <I18nProvider initialLanguage="en">
        <TripCollaborationBudget
          trip={{ id: 't-live', title: 'Live Trip', role: 'OWNER' }}
          currentUserRole="OWNER"
          useLiveApi
          onBack={vi.fn()}
        />
      </I18nProvider>,
    );

    fireEvent.change(screen.getByLabelText('Proposed place *'), {
      target: { value: 'My Khe Beach' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Submit proposal' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/require the live proposal API/);
  });

  it('hands off Profile business submission to Admin Management Details with all photos', async () => {
    function HandoffHarness() {
      const [providers, setProviders] = useState<ProviderProfile[]>([fixtureProviderProfile]);
      return (
        <I18nProvider initialLanguage="en">
          <FeatureProvider>
            <Profile
              user={adminUser}
              tripCount={1}
              onTrips={vi.fn()}
              useLiveApi={false}
              providerProfile={providers[0]}
              onProviderSubmitted={(submitted) =>
                setProviders((prev) => prev.map((p) => (p.id === submitted.id ? submitted : p)))
              }
            />
            <AdminDashboard isAdmin initialProviders={providers} />
          </FeatureProvider>
        </I18nProvider>
      );
    }

    render(<HandoffHarness />);

    fireEvent.change(screen.getByLabelText(/Photos/), {
      target: { value: 'https://cdn.example.com/1.jpg\nhttps://cdn.example.com/2.jpg' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save business profile' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit for review' }));

    fireEvent.click(screen.getByRole('button', { name: 'Details' }));
    expect(screen.getByText('https://cdn.example.com/1.jpg')).toBeInTheDocument();
    expect(screen.getByText('https://cdn.example.com/2.jpg')).toBeInTheDocument();
    expect(screen.getByText('Submitted photos (2)')).toBeInTheDocument();
  });

  it('refreshes the affected Admin item on 409 conflict and preserves the entered reason', async () => {
    const pendingProfile: ProviderProfile = {
      ...fixtureProviderProfile,
      status: 'PENDING',
      version: 1,
    };
    const refreshedProfile: ProviderProfile = {
      ...pendingProfile,
      version: 2,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/admin/providers/') && init?.method === 'POST') {
        return new Response(JSON.stringify({ message: 'Stale version' }), {
          status: 409,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/admin/providers')) {
        return new Response(JSON.stringify({ items: [refreshedProfile], page: 1, total: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ items: [], page: 1, total: 0 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <I18nProvider initialLanguage="en">
          <AdminDashboard isAdmin useLiveApi initialProviders={[pendingProfile]} />
        </I18nProvider>,
      );

      const reasonInput = screen.getByLabelText(/Decision reason/);
      fireEvent.change(reasonInput, { target: { value: 'Missing storefront photo' } });
      fireEvent.click(screen.getByRole('button', { name: 'Reject profile' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(/v2/);
      expect(reasonInput).toHaveValue('Missing storefront photo');
      await waitFor(() => {
        expect(screen.getByText(/PENDING · v2/)).toBeInTheDocument();
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('switches Collaboration, Budget, Validation, and Admin screens between English and Vietnamese consistently', async () => {
    const trip = {
      id: 'trip-en-1',
      title: 'Da Nang Escape',
      destination: 'Da Nang',
      role: 'OWNER',
      budget: '4000000',
    };

    render(
      <I18nProvider initialLanguage="en">
        <FeatureProvider>
          <PlannerHeader
            user={adminUser}
            activePage="trips"
            onPlanner={vi.fn()}
            onOpen={vi.fn()}
            onNavigate={vi.fn()}
          />
          <TripCollaborationBudget trip={trip} currentUserRole="OWNER" onBack={vi.fn()} />
          <AdminDashboard isAdmin />
        </FeatureProvider>
      </I18nProvider>,
    );

    // Verify English labels, validation, and balance meanings
    expect(screen.getByText('Budget & VND Balances')).toBeInTheDocument();
    expect(screen.getByText('Owed back')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter a valid email address to send an invitation.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reject profile' }));
    expect(screen.getAllByRole('alert')[1]).toHaveTextContent(
      'A reason is required when rejecting a business profile.',
    );

    // Switch language via the header language selector and verify Vietnamese across screens
    fireEvent.click(screen.getByRole('button', { name: 'Language: English' }));
    expect(screen.getByText('Ngân sách & Số dư VND')).toBeInTheDocument();
    expect(screen.getByText('Được nhận lại')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gửi lời mời' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Từ chối hồ sơ' })).toBeInTheDocument();
  });

  it('does not show fixture data in Profile business form or confirm saves in live API mode', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(JSON.stringify({ message: 'Forbidden' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      render(
        <I18nProvider initialLanguage="en">
          <FeatureProvider>
            <Profile user={adminUser} tripCount={1} onTrips={vi.fn()} useLiveApi />
            <AdminDashboard isAdmin useLiveApi />
          </FeatureProvider>
        </I18nProvider>,
      );

      // Profile business form starts empty rather than fixture data in live API mode
      expect(screen.getByLabelText('Business name *')).toHaveValue('');
      expect(screen.queryByDisplayValue('Bếp Nhà Hội An')).not.toBeInTheDocument();

      // Admin live mode surfaces server-side 403 enforcement cleanly
      expect(await screen.findByRole('alert')).toHaveTextContent(/403 Forbidden/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
