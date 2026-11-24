import { render, screen } from '@testing-library/react';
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
