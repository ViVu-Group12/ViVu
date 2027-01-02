import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { ProviderProfileForm } from '../src/providers/ProviderProfileForm';
import { ProviderWorkspace } from '../src/providers/ProviderWorkspace';
import { Trips } from '../src/Trips';

afterEach(() => {
  vi.unstubAllGlobals();
  history.replaceState(null, '', '/');
  localStorage.removeItem('vivu.language');
});

it('saves a draft before submitting its current version and translates the resulting status', async () => {
  const draft = {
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
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json(draft, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ ...draft, status: 'PENDING', version: 2 }));
  vi.stubGlobal('fetch', fetchMock);
  const view = render(<ProviderProfileForm language="English" />);
  fireEvent.change(await screen.findByLabelText(/Business name/), {
    target: { value: draft.businessName },
  });
  fireEvent.change(screen.getByLabelText(/Business address/), { target: { value: draft.address } });
  fireEvent.change(screen.getByLabelText(/Contact email/), {
    target: { value: draft.contactEmail },
  });
  fireEvent.change(screen.getByLabelText(/Photos.*HTTPS/), {
    target: { value: draft.photoUrls[0] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save business profile' }));
  const submit = await screen.findByRole('button', { name: 'Submit for review' });
  fireEvent.click(submit);
  expect(await screen.findByText(/Pending review/)).toBeInTheDocument();
  expect(fetchMock).toHaveBeenNthCalledWith(
    3,
    '/api/providers/profile/submission',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ expectedVersion: 1 }),
    }),
  );
  view.rerender(<ProviderProfileForm language="Tiếng Việt" />);
  expect(screen.getByText(/Đang chờ duyệt/)).toBeInTheDocument();
  expect(screen.getByText('Đã gửi hồ sơ doanh nghiệp để duyệt.')).toBeInTheDocument();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
});

it('shows Vietnamese email validation and sends no write for an invalid draft', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ProviderProfileForm language="Tiếng Việt" />);
  fireEvent.change(await screen.findByLabelText(/Tên doanh nghiệp/), {
    target: { value: 'Lotus Tours' },
  });
  fireEvent.change(screen.getByLabelText(/Địa chỉ doanh nghiệp/), {
    target: { value: '12 Hue Street' },
  });
  fireEvent.change(screen.getByLabelText(/Email liên hệ/), { target: { value: 'invalid' } });
  fireEvent.click(screen.getByRole('button', { name: 'Lưu hồ sơ doanh nghiệp' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Hãy nhập email liên hệ hợp lệ.');
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('supports single-click Save & Submit for Review and surfaces role sync when approved in #provider', async () => {
  const saved = {
    businessName: 'Da Nang Kitchen',
    address: '88 Bach Dang',
    contactEmail: 'owner@kitchen.example.com',
    websiteUrl: null,
    phone: null,
    photoUrls: [],
    status: 'DRAFT',
    version: 1,
    lastDecisionReason: null,
  };
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json(saved, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ ...saved, status: 'PENDING', version: 2 }));
  vi.stubGlobal('fetch', fetchMock);

  render(
    <I18nProvider>
      <ProviderWorkspace
        user={{ id: 'u1', email: 't@example.com', displayName: 'Traveler', role: 'TRAVELER' }}
      />
    </I18nProvider>,
  );

  fireEvent.change(await screen.findByLabelText(/Business name/), {
    target: { value: saved.businessName },
  });
  fireEvent.change(screen.getByLabelText(/Business address/), { target: { value: saved.address } });
  fireEvent.change(screen.getByLabelText(/Contact email/), {
    target: { value: saved.contactEmail },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save & Submit for Review' }));

  expect(await screen.findByText('Business profile submitted for review.')).toBeInTheDocument();
  expect(screen.getByText('Application under review')).toBeInTheDocument();

  // When an approved profile loads for a TRAVELER session, ProviderWorkspace calls onRefreshUser
  // and updating user.role does NOT trigger a redundant GET /providers/profile
  const onRefreshUser = vi.fn();
  const approvedFetch = vi.fn(async () =>
    Response.json({ ...saved, status: 'APPROVED', version: 3 }),
  );
  vi.stubGlobal('fetch', approvedFetch);
  const { rerender } = render(
    <I18nProvider>
      <ProviderWorkspace
        user={{ id: 'u1', email: 't@example.com', displayName: 'Traveler', role: 'TRAVELER' }}
        onRefreshUser={onRefreshUser}
      />
    </I18nProvider>,
  );
  await waitFor(() => expect(onRefreshUser).toHaveBeenCalledTimes(1));
  rerender(
    <I18nProvider>
      <ProviderWorkspace
        user={{ id: 'u1', email: 't@example.com', displayName: 'Traveler', role: 'PROVIDER' }}
        onRefreshUser={onRefreshUser}
      />
    </I18nProvider>,
  );
  expect(approvedFetch).toHaveBeenCalledTimes(1);
});

it('shows Provider Portal top-level tab only to PROVIDER users and offers Become a Provider entry for TRAVELER', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.includes('/providers/profile')) return new Response(null, { status: 404 });
      if (url.includes('/providers/services'))
        return Response.json({ items: [], page: 1, total: 0 });
      return Response.json({ items: [] });
    }),
  );

  const { rerender } = render(
    <I18nProvider>
      <Trips
        user={{ id: 'u1', email: 't@example.com', displayName: 'Traveler', role: 'TRAVELER' }}
        onExpired={vi.fn()}
      />
    </I18nProvider>,
  );
  await screen.findByRole('heading', { name: 'My Trips' });
  expect(screen.queryByRole('button', { name: 'Provider Portal' })).not.toBeInTheDocument();

  // Traveler reaches #provider via Account menu -> Become a Provider
  fireEvent.click(screen.getByRole('button', { name: 'Account menu' }));
  fireEvent.click(screen.getByRole('button', { name: 'Become a Provider' }));
  expect(await screen.findByRole('heading', { name: 'Provider Portal' })).toBeInTheDocument();
  expect(location.hash).toBe('#provider');

  // Once server grants PROVIDER role, top-level Provider Portal nav tab appears
  rerender(
    <I18nProvider>
      <Trips
        user={{ id: 'u1', email: 't@example.com', displayName: 'Traveler', role: 'PROVIDER' }}
        onExpired={vi.fn()}
      />
    </I18nProvider>,
  );
  expect(screen.getByRole('button', { name: 'Provider Portal' })).toBeInTheDocument();
});
