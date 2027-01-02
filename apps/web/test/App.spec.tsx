import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { I18nProvider } from '../src/i18n/I18nContext';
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
  afterEach(() => {
    localStorage.removeItem('vivu.language');
  });
  it('shows login rather than private Trips without a session', async () => {
    history.replaceState(null, '', '/');
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByText('Your trips')).not.toBeInTheDocument();
  });
  it('requires sign-in on /discover without exposing a guest catalog or calling discovery/Goong APIs', async () => {
    history.replaceState(null, '', '/discover');
    const fetcher = vi.fn(async (input: unknown) => {
      const url = String(input);
      if (url.endsWith('/v1/me')) return new Response('{}', { status: 401 });
      return Response.json({ googleEnabled: false, emailPreview: true });
    });
    vi.stubGlobal('fetch', fetcher);
    try {
      render(<App />);
      expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Discover Vietnam' })).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /guest|discover/i })).not.toBeInTheDocument();
      expect(fetcher.mock.calls.some(([input]) => String(input).includes('/discovery/'))).toBe(
        false,
      );
      expect(fetcher.mock.calls.some(([input]) => String(input).includes('/maps/places'))).toBe(
        false,
      );
    } finally {
      history.replaceState(null, '', '/');
    }
  });
  it('syncs the AccountCard language toggle with shared I18nContext and translates auth UI copy', async () => {
    history.replaceState(null, '', '/');
    localStorage.setItem('vivu.language', 'vi');
    const view = render(
      <I18nProvider>
        <App />
      </I18nProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeInTheDocument();
    const toggleToEn = screen.getByRole('button', { name: 'Switch to English' });
    expect(toggleToEn).toHaveTextContent('VI');

    fireEvent.click(toggleToEn);
    expect(localStorage.getItem('vivu.language')).toBe('en');
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign In' })).toBeInTheDocument();
    const toggleToVi = screen.getByRole('button', { name: 'Switch to Tiếng Việt' });
    expect(toggleToVi).toHaveTextContent('EN');

    fireEvent.click(toggleToVi);
    expect(localStorage.getItem('vivu.language')).toBe('vi');
    expect(screen.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Switch to English' })).toHaveTextContent('VI');

    view.unmount();
  });
});

const user = { id: 'user-1', email: 'user@example.com', displayName: 'Traveler', role: 'TRAVELER' };
async function openNameEditor() {
  fireEvent.click(await screen.findByRole('button', { name: 'Profile & settings' }));
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveAttribute('readonly');
  fireEvent.click(screen.getByRole('button', { name: 'Edit display name' }));
  return screen.getByRole('dialog', { name: 'Edit display name' });
}
function signedInFetch(update: (options: RequestInit) => Promise<Response>) {
  history.replaceState(null, '', '/');
  const fetcher = vi.fn(async (input: unknown, options: RequestInit = {}) => {
    if (String(input).endsWith('/providers/profile')) return new Response(null, { status: 404 });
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
  await openNameEditor();
  fireEvent.change(screen.getByRole('textbox', { name: 'Display name' }), {
    target: { value: 'New Name' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
  expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  finish(new Response(JSON.stringify({ ...user, displayName: 'New Name' })));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('New Name');
  expect(screen.getByRole('heading', { name: 'New Name' })).toBeInTheDocument();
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
  await openNameEditor();
  fireEvent.change(screen.getByRole('textbox', { name: 'Display name' }), {
    target: { value: 'xx' },
  });
  fireEvent.submit(screen.getByRole('form', { name: 'Edit display name' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Use 3–30 characters.');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Traveler');
  fireEvent.click(screen.getByRole('button', { name: 'Edit display name' }));
  expect(screen.getByRole('textbox', { name: 'Display name' })).toHaveValue('Traveler');
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() =>
    expect(fetcher.mock.calls.filter(([, options]) => options?.method === 'PATCH')).toHaveLength(1),
  );
});
it('returns to sign-in when the session expires while saving a name', async () => {
  sessionStorage.setItem(
    `vivu.trip-assistant:${user.id}:explore`,
    JSON.stringify({ turns: [], question: 'Secret draft', allergenReview: false }),
  );
  signedInFetch(
    async () =>
      new Response(JSON.stringify({ code: 'AUTH_REQUIRED', message: 'Sign in required.' }), {
        status: 401,
      }),
  );
  render(<App />);
  await openNameEditor();
  fireEvent.submit(screen.getByRole('form', { name: 'Edit display name' }));
  expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
  expect(screen.getByText('Your session expired. Please sign in again.')).toBeInTheDocument();
  expect(sessionStorage.getItem(`vivu.trip-assistant:${user.id}:explore`)).toBeNull();
});

it('dismisses the name editor with Escape without saving changes', async () => {
  const fetcher = signedInFetch(async () => new Response(JSON.stringify(user)));
  render(<App />);
  const dialog = await openNameEditor();
  fireEvent.change(screen.getByRole('textbox', { name: 'Display name' }), {
    target: { value: 'Unsaved name' },
  });
  fireEvent(dialog, new Event('cancel', { cancelable: true }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Full name' })).toHaveValue('Traveler');
  expect(fetcher.mock.calls.filter(([, options]) => options?.method === 'PATCH')).toHaveLength(0);
});

it('clears only the signed-out account’s assistant chats', async () => {
  signedInFetch(vi.fn());
  const own = 'vivu.trip-assistant:user-1:trip';
  const other = 'vivu.trip-assistant:user-10:trip';
  sessionStorage.setItem(own, 'saved');
  sessionStorage.setItem(other, 'saved');
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await waitFor(() => expect(sessionStorage.getItem(own)).toBeNull());
  expect(sessionStorage.getItem(other)).toBe('saved');
  sessionStorage.removeItem(other);
});
