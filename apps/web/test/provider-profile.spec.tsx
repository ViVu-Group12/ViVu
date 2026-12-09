import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ProviderProfileForm } from '../src/providers/ProviderProfileForm';

afterEach(() => vi.unstubAllGlobals());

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
