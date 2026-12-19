export type TravelerPage =
  'trips' | 'home' | 'explore' | 'destinations' | 'place' | 'profile' | 'admin';

export function pageFromHash(hash: string): TravelerPage {
  const value = hash.replace(/^#/, '').split('/')[0];
  return ['home', 'explore', 'destinations', 'place', 'profile', 'admin'].includes(value)
    ? (value as TravelerPage)
    : 'trips';
}
