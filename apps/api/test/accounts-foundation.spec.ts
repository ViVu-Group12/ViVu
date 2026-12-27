import { describe, it, expect } from '@jest/globals';
import { registrationInput, profileInput } from '../src/accounts/policy.js';
import { Passwords } from '../src/accounts/passwords.js';

const valid = {
  displayName: '  Traveler  ',
  email: '  USER@Example.com ',
  password: 'Travel Safely!2026',
};
describe('US001 approved account policy', () => {
  it('normalizes identity fields but preserves the password exactly', () => {
    expect(registrationInput({ ...valid, password: ' Travel Safely!2026 ' })).toEqual({
      displayName: 'Traveler',
      email: 'user@example.com',
      password: ' Travel Safely!2026 ',
    });
  });
  it('enforces the user-selected name and password rules', () => {
    for (const displayName of ['ab', 'x'.repeat(31), '   '])
      expect(() => registrationInput({ ...valid, displayName })).toThrow();
    for (const password of [
      'Short!123',
      'lowercaseonly!1234',
      'NoDigitsHere!Abc',
      'NoSymbolsHere1234',
      'A1!' + 'x'.repeat(126),
    ])
      expect(() => registrationInput({ ...valid, password })).toThrow();
    expect(
      registrationInput({ ...valid, displayName: '旅人三', password: '旅人 Adventures!123' })
        .displayName,
    ).toBe('旅人三');
    expect(registrationInput({ ...valid, displayName: 'x'.repeat(30) }).displayName).toHaveLength(
      30,
    );
  });
  it('rejects public role injection and profile field escalation', () => {
    for (const role of ['ADMIN', 'PROVIDER', 'TRAVELER', 'OWNER', 'EDITOR', 'VIEWER'])
      expect(() => registrationInput({ ...valid, role })).toThrow();
    expect(() => registrationInput({ ...valid, extra: true })).toThrow();
    expect(() => profileInput({ displayName: 'Traveler', email: 'other@example.com' })).toThrow();
    expect(profileInput({ displayName: '  New Name  ' })).toEqual({ displayName: 'New Name' });
  });
});
describe('approved scrypt and capacity', () => {
  const passwords = new Passwords();
  it('persists exact cost parameters and random salt, and verifies without credential leakage', async () => {
    const a = await passwords.hash(valid.password),
      b = await passwords.hash(valid.password);
    expect(a).toMatch(/^scrypt\$1\$131072\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    expect(a).not.toBe(b);
    expect(await passwords.verify(valid.password, a)).toBe(true);
    expect(await passwords.verify('Wrong Password!123', a)).toBe(false);
    expect(await passwords.verify(valid.password, 'malformed')).toBe(false);
    expect(await passwords.verify(valid.password, null)).toBe(false);
  });
  it('rejects a third active operation with 503 and releases capacity after completion', async () => {
    const a = passwords.hash(valid.password),
      b = passwords.hash(valid.password);
    await expect(passwords.hash(valid.password)).rejects.toMatchObject({ status: 503 });
    await Promise.all([a, b]);
    await expect(passwords.hash(valid.password)).resolves.toMatch(/^scrypt\$/);
  });
});
