import { isEmail } from 'class-validator';
import { AccountError, invalid } from './errors.js';

export function objectInput(body: unknown, keys: string[]) {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    invalid({ body: 'A JSON object is required.' });
  const data = body as Record<string, unknown>;
  if (Object.hasOwn(data, 'role'))
    throw new AccountError(403, 'ROLE_FORBIDDEN', 'Account roles cannot be assigned here.', {
      role: 'Role is managed by the server.',
    });
  const unknown = Object.keys(data).filter((key) => !keys.includes(key));
  if (unknown.length) invalid(Object.fromEntries(unknown.map((key) => [key, 'Unexpected field.'])));
  return data;
}
export function normalizedEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !isEmail(email))
    invalid({ email: 'Enter a valid email address of at most 254 characters.' });
  return email;
}
export function displayNameInput(value: unknown) {
  const name = typeof value === 'string' ? value.trim() : '';
  if ([...name].length < 3 || [...name].length > 30)
    invalid({ displayName: 'Use 3–30 characters.' });
  return name;
}
export function registrationInput(body: unknown) {
  const data = objectInput(body, ['displayName', 'email', 'password']);
  const displayName = displayNameInput(data.displayName),
    email = normalizedEmail(data.email);
  const password = typeof data.password === 'string' ? data.password : '';
  if (
    [...password].length < 15 ||
    [...password].length > 128 ||
    !/\p{Lu}/u.test(password) ||
    !/\p{Nd}/u.test(password) ||
    !/[\p{P}\p{S}]/u.test(password)
  ) {
    invalid({
      password: 'Use 15–128 characters, including an uppercase letter, a number and a symbol.',
    });
  }
  return { displayName, email, password };
}
export function loginInput(body: unknown) {
  const data = objectInput(body, ['email', 'password', 'rememberMe']);
  const email = normalizedEmail(data.email);
  if (
    typeof data.password !== 'string' ||
    [...data.password].length < 1 ||
    [...data.password].length > 128
  )
    invalid({ password: 'Enter your password (at most 128 characters).' });
  return { email, password: data.password as string, rememberMe: rememberInput(data.rememberMe) };
}
export function rememberInput(value: unknown) {
  if (value !== undefined && typeof value !== 'boolean')
    invalid({ rememberMe: 'Use true or false.' });
  return value === true;
}
export function profileInput(body: unknown) {
  const data = objectInput(body, ['displayName']);
  return { displayName: displayNameInput(data.displayName) };
}
export function resendInput(body: unknown) {
  return { email: normalizedEmail(objectInput(body, ['email']).email) };
}
export function verificationInput(body: unknown) {
  const data = objectInput(body, ['email', 'code']);
  const email = normalizedEmail(data.email);
  if (typeof data.code !== 'string' || !/^[0-9]{6}$/.test(data.code))
    invalid({ code: 'Enter the six-digit code.' });
  return { email, code: data.code as string };
}
