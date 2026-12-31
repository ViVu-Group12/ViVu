import { describe, it, expect, jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { HEALTH_QUERY_TIMEOUT_MS, HealthController } from '../src/health/health.controller.js';
import { Database } from '../src/database.js';

function createMockResponse() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    setHeader: jest.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    }),
    status: jest.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: jest.fn((payload: unknown) => {
      res.body = payload;
      return res;
    }),
    headers,
  };
  return res;
}

describe('HealthController', () => {
  it('returns 200 ok with Cache-Control: no-store when SELECT 1 succeeds', async () => {
    const db = { pool: { query: jest.fn(async () => ({ rows: [{ '?column?': 1 }] })) } };
    const controller = new HealthController(db as any, 50);
    const res = createMockResponse();

    await controller.check(res as any);

    expect(db.pool.query).toHaveBeenCalledWith('SELECT 1');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('returns 503 without leaking SQL error details when query fails', async () => {
    const db = {
      pool: {
        query: jest.fn(async () => {
          throw new Error('password authentication failed for user "neondb_owner"');
        }),
      },
    };
    const controller = new HealthController(db as any, 50);
    const loggerSpy = jest
      .spyOn((controller as any).logger, 'error')
      .mockImplementation(() => undefined);
    const res = createMockResponse();

    await controller.check(res as any);

    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ status: 'error', database: 'down' });
    expect(JSON.stringify(res.body)).not.toContain('password');
    expect(loggerSpy).toHaveBeenCalledTimes(1);
    loggerSpy.mockRestore();
  });

  it('returns 503 on query timeout and suppresses late post-timeout rejection', async () => {
    let rejectLate: ((reason?: unknown) => void) | undefined;
    const db = {
      pool: {
        query: jest.fn(
          () =>
            new Promise((_resolve, reject) => {
              rejectLate = reject;
            }),
        ),
      },
    };
    const controller = new HealthController(db as any, 20);
    const loggerSpy = jest
      .spyOn((controller as any).logger, 'error')
      .mockImplementation(() => undefined);
    const res = createMockResponse();

    await controller.check(res as any);
    rejectLate?.(new Error('late failure after timeout'));
    await new Promise((resolve) => setTimeout(resolve, 5));

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({ status: 'error', database: 'down' });
    loggerSpy.mockRestore();
  });

  it('resolves through NestJS DI with the default 5000ms timeout and no auth guards', async () => {
    const classGuards = Reflect.getMetadata('__guards__', HealthController) ?? [];
    const methodGuards = Reflect.getMetadata('__guards__', HealthController.prototype.check) ?? [];
    expect(classGuards).toHaveLength(0);
    expect(methodGuards).toHaveLength(0);

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: Database, useValue: { pool: { query: jest.fn() } } }],
    }).compile();

    const controller = moduleRef.get(HealthController);
    expect((controller as any).timeoutMs).toBe(HEALTH_QUERY_TIMEOUT_MS);
    expect(HEALTH_QUERY_TIMEOUT_MS).toBe(5000);
  });
});
