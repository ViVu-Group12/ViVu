import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';

describe('App Component', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({ items: [] }),
      })),
    );
  });

  it('renders title and empty trips message cleanly', async () => {
    render(<App />);
    expect(screen.getByText('Your trips')).toBeInTheDocument();
    expect(await screen.findByText(/No trips yet/i)).toBeInTheDocument();
  });
});
