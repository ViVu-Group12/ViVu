export type UserRole = 'TRAVELER' | 'PROVIDER' | 'ADMIN';
export type UserCapabilities = {
  canManageTrips?: boolean;
  canAccessProviderWorkspace?: boolean;
  canAccessAdminDashboard?: boolean;
};
export type User = {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  capabilities?: UserCapabilities;
};
export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fieldErrors: Record<string, string> = {},
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  try {
    response = await fetch(`/api${path}`, {
      ...options,
      credentials: 'same-origin',
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(options.method && options.method !== 'GET' ? { 'X-Vivu-Request': '1' } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new ApiFailure(
      0,
      'NETWORK_ERROR',
      'We could not connect. Check your connection and try again.',
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiFailure(
      response.status,
      body.code || 'REQUEST_FAILED',
      body.message || 'The request could not be completed. Please try again.',
      body.fieldErrors || {},
      Number(response.headers.get('retry-after')) || undefined,
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export const post = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'POST', body: JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) =>
  api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
export const del = <T = void>(path: string) => api<T>(path, { method: 'DELETE' });
