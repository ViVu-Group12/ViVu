import { it, expect, jest } from '@jest/globals';
import { Logger } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { HttpErrorFilter } from '../src/http-error.filter.js';

it('logs a correlated server failure without exception details, credentials or query strings', () => {
  let status = 0,
    body: Record<string, unknown> = {};
  const response = {
    status(value: number) {
      status = value;
      return this;
    },
    json(value: Record<string, unknown>) {
      body = value;
    },
    setHeader() {},
  };
  const request = {
    method: 'POST',
    url: '/api/v1/auth/logout?token=PRIVATE_QUERY',
    route: { path: '/api/v1/auth/logout' },
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => response, getRequest: () => request }),
  } as unknown as ArgumentsHost;
  const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  try {
    new HttpErrorFilter().catch(
      Object.assign(new Error('PRIVATE_CREDENTIAL_AND_SQL'), { code: '08006' }),
      host,
    );
    expect(status).toBe(503);
    expect(body).toMatchObject({ code: 'SERVICE_UNAVAILABLE', requestId: expect.any(String) });
    expect(logged).toHaveBeenCalled();
    expect(logged.mock.calls[0][0]).toMatchObject({
      status: 503,
      requestId: body.requestId,
      route: '/api/v1/auth/logout',
    });
    const serialized = JSON.stringify([body, logged.mock.calls]);
    expect(serialized).not.toContain('PRIVATE');
  } finally {
    logged.mockRestore();
  }
});
