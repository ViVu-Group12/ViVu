import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { I18nProvider } from '../src/i18n/I18nContext';
import { Profile } from '../src/trips/Profile';

function profile() {
  return render(
    <I18nProvider>
      <Profile tripCount={0} onTrips={vi.fn()} />
    </I18nProvider>,
  );
}

afterEach(() => localStorage.removeItem('vivu.language'));

it('US002-AC11 offers only supported preferences and shares language across visits', () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  localStorage.setItem('vivu.language', 'invalid');
  const view = profile();
  expect(screen.getByText('VND (₫)')).toBeVisible();
  expect(screen.queryByRole('button', { name: /VND|USD|Save Preferences/ })).toBeNull();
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
  const blocked = () => {
    throw new Error('Storage unavailable');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked, removeItem: vi.fn() });
  profile();
  const vietnamese = screen.getByRole('button', { name: 'Tiếng Việt' });
  fireEvent.click(vietnamese);
  expect(vietnamese).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('dialog')).toBeNull();
});
