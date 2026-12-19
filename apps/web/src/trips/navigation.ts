export type TravelerPage = 'trips' | 'home' | 'explore' | 'destinations' | 'place' | 'profile';
export function pageFromHash(hash: string): TravelerPage {
  const value = hash.replace(/^#/, '').split('/')[0];
  return ['home', 'explore', 'destinations', 'place', 'profile'].includes(value)
    ? (value as TravelerPage)
    : 'trips';
}
