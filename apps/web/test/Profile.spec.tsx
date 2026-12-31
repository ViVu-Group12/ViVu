import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { FeatureProvider } from '../src/trips/FeatureNotice';
import { PlannerHeader } from '../src/trips/PlannerHeader';
import { Profile } from '../src/trips/Profile';

const signedInUser = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Lan Vu',
  email: 'traveler@example.com',
  role: 'TRAVELER' as const,
};

function profile() {
  return render(
    <I18nProvider>
      <Profile tripCount={0} onTrips={vi.fn()} />
    </I18nProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.removeItem('vivu.language');
});

it('US002-AC11 offers only supported preferences and shares language across visits', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  localStorage.setItem('vivu.language', 'invalid');
  const view = profile();
  expect(screen.getByText('VND (₫)')).toBeVisible();
  expect(screen.queryByRole('button', { name: /VND|USD|Save Preferences/ })).toBeNull();
  expect(screen.queryByText('Saved')).toBeNull();
  expect(screen.queryByLabelText('Home city')).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.queryByText(/Sprint 3/)).toBeNull();
  expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Tiếng Việt' }));
  expect(localStorage.getItem('vivu.language')).toBe('vi');
  view.unmount();
  profile();
  expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  fireEvent.click(screen.getByRole('button', { name: 'English' }));
  expect(localStorage.getItem('vivu.language')).toBe('en');
  expect(request).not.toHaveBeenCalled();
});

it('keeps language selection usable in memory when storage is blocked', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  const blocked = () => {
    throw new Error('Storage unavailable');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: blocked });
  profile();
  const vietnamese = screen.getByRole('button', { name: 'Tiếng Việt' });
  const english = screen.getByRole('button', { name: 'English' });
  fireEvent.click(vietnamese);
  expect(vietnamese).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(english);
  expect(english).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(request).not.toHaveBeenCalled();
});

it('syncs shared language across PlannerHeader, Profile, and both provider panels without account writes', async () => {
  const providerProfile = {
    businessName: 'Lotus Tours',
    address: '12 Hue Street',
    contactEmail: 'contact@example.com',
    websiteUrl: null,
    phone: null,
    photoUrls: ['https://example.com/business.jpg'],
    status: 'DRAFT',
    version: 1,
    lastDecisionReason: null,
  };
  const request = vi.fn(async (input: unknown, _options?: RequestInit) => {
    const url = String(input);
    if (url.includes('/providers/services')) {
      return Response.json({ items: [], page: 1, total: 0 });
    }
    return Response.json(providerProfile);
  });
  vi.stubGlobal('fetch', request);

  render(
    <FeatureProvider>
      <I18nProvider>
        <PlannerHeader user={signedInUser} onPlanner={vi.fn()} onOpen={vi.fn()} />
        <Profile user={signedInUser} tripCount={0} onTrips={vi.fn()} />
      </I18nProvider>
    </FeatureProvider>,
  );

  expect(
    await screen.findByRole('heading', { name: 'Business Profile & Verification' }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Manage Service Listings' }));
  expect(await screen.findByRole('heading', { name: 'Service Listings (0)' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Switch to Tiếng Việt' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Tiếng Việt' }));
  expect(screen.getByRole('heading', { name: 'Hồ sơ doanh nghiệp & Xác minh' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Danh sách dịch vụ (0)' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Switch to English' })).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Switch to English' }));
  expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('heading', { name: 'Business Profile & Verification' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Service Listings (0)' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Switch to Tiếng Việt' })).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Switch to Tiếng Việt' }));
  expect(screen.getByRole('button', { name: 'Tiếng Việt' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByRole('heading', { name: 'Hồ sơ doanh nghiệp & Xác minh' })).toBeVisible();
  expect(await screen.findByRole('heading', { name: 'Danh sách dịch vụ (0)' })).toBeVisible();
  expect(screen.queryByRole('dialog')).toBeNull();

  await waitFor(() => expect(request).toHaveBeenCalled());
  expect(
    request.mock.calls.every(
      ([url, options]) =>
        !String(url).includes('/me') && (!options?.method || options.method === 'GET'),
    ),
  ).toBe(true);
});
