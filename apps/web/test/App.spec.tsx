import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
describe('account application entry', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input) =>
        String(input).endsWith('/v1/me')
          ? new Response(JSON.stringify({ code: 'AUTH_REQUIRED', message: 'Sign in required.' }), {
              status: 401,
            })
          : new Response(JSON.stringify({ googleEnabled: false, emailPreview: true }), {
              status: 200,
            }),
      ),
    );
  });
  it('shows login rather than private Trips without a session', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByText('Your trips')).not.toBeInTheDocument();
  });
});

const user = { id: 'user-1', email: 'user@example.com', displayName: 'Traveler', role: 'TRAVELER' };
function signedInFetch(update: (options: RequestInit) => Promise<Response>) {
  const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
    if (String(input).endsWith('/v1/me'))
      return options.method === 'PATCH' ? update(options) : new Response(JSON.stringify(user));
    return new Response(
      JSON.stringify(
        String(input).includes('/trips')
          ? { items: [] }
          : { googleEnabled: false, emailPreview: true },
      ),
    );
  });
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}
it('edits the display name, shows saving state and persists the returned profile', async () => {
  let finish!: (value: Response) => void;
  const fetcher = signedInFetch(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit display name' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Display name' }), {
    target: { value: 'New Name' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
  expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  finish(new Response(JSON.stringify({ ...user, displayName: 'New Name' })));
  expect(await screen.findByText('New Name')).toBeInTheDocument();
  expect(fetcher).toHaveBeenCalledWith(
    '/api/v1/me',
    expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ displayName: 'New Name' }) }),
  );
});
it('keeps a rejected name editable and cancels without changing the profile', async () => {
  const fetcher = signedInFetch(
    async () =>
      new Response(
        JSON.stringify({
          code: 'VALIDATION_ERROR',
          message: 'Invalid profile.',
          fieldErrors: { displayName: 'Use 3–30 characters.' },
        }),
        { status: 400 },
      ),
  );
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit display name' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Display name' }), {
    target: { value: 'xx' },
  });
  fireEvent.submit(screen.getByRole('form', { name: 'Edit display name' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Use 3–30 characters.');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByText('Traveler')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Edit display name' }));
  expect(screen.getByRole('textbox', { name: 'Display name' })).toHaveValue('Traveler');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() =>
    expect(fetcher.mock.calls.filter(([, options]) => options?.method === 'PATCH')).toHaveLength(1),
  );
});
it('returns to sign-in when the session expires while saving a name', async () => {
  signedInFetch(
    async () =>
      new Response(JSON.stringify({ code: 'AUTH_REQUIRED', message: 'Sign in required.' }), {
        status: 401,
      }),
  );
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Edit display name' }));
  fireEvent.submit(screen.getByRole('form', { name: 'Edit display name' }));
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  expect(screen.getByText('Your session expired. Please sign in again.')).toBeInTheDocument();
});
