import type { Request, Response } from 'express';
import { AccountError } from './errors.js';
import { digest } from './repository.js';
import { settings } from '../config.js';
import { unauthorized } from './sessions.js';

export function cookie(request: Pick<Request, 'headers'>, name: string) {
  const values = [
    ...new Set(
      (request.headers.cookie ?? '')
        .split(';')
        .map((part) => part.trim())
        .filter((part) => part.startsWith(`${name}=`))
        .map((part) => part.slice(name.length + 1)),
    ),
  ];
  if (values.length > 1) throw unauthorized();
  return values[0] || undefined;
}
export function requestToken(request: Pick<Request, 'headers'>) {
  const fromCookie = cookie(request, 'vivu.sid');
  const authorization = request.headers.authorization;
  const bearer = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (authorization && !bearer) throw unauthorized();
  if (fromCookie && bearer && fromCookie !== bearer)
    throw new AccountError(400, 'AMBIGUOUS_SESSION', 'Use one session credential per request.');
  return fromCookie || bearer;
}
export function previousToken(request: Pick<Request, 'headers'>) {
  try {
    return requestToken(request);
  } catch {
    return undefined;
  }
}
function value(name: string, token: string, path: string, maxAge?: number) {
  return `${name}=${token}; Path=${path}; HttpOnly; SameSite=Lax${settings().origin.startsWith('https://') ? '; Secure' : ''}${maxAge !== undefined ? `; Max-Age=${maxAge}` : ''}`;
}
export function setSession(response: Response, session: { token: string; rememberMe: boolean }) {
  response.append(
    'Set-Cookie',
    value('vivu.sid', session.token, '/api', session.rememberMe ? 2592000 : undefined),
  );
  response.append('Set-Cookie', value('vivu.sid', '', '/api/v1', 0));
}
export function clearSession(response: Response) {
  response.append('Set-Cookie', value('vivu.sid', '', '/api', 0));
  response.append('Set-Cookie', value('vivu.sid', '', '/api/v1', 0));
}
export function googleCookieName(state: unknown) {
  return typeof state === 'string' && /^[A-Za-z0-9_-]{43}$/.test(state)
    ? `vivu.google.${digest(state).slice(0, 32)}`
    : undefined;
}
export function setGoogleBinding(response: Response, state: string, binding?: string) {
  const name = googleCookieName(state);
  if (name)
    response.append(
      'Set-Cookie',
      value(name, binding ?? '', '/api/v1/auth/google', binding ? 600 : 0),
    );
}
export function setSignupProof(response: Response, token?: string) {
  response.append('Set-Cookie', value('vivu.signup', token ?? '', '/api/v1/auth', token ? 600 : 0));
}
