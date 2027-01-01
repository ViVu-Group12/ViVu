import { describe, it, expect, jest } from '@jest/globals';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  ROOT,
  resolveBindHost,
  resolveDbPoolMax,
  resolvePort,
  resolveTrustProxy,
} from '../src/config.js';
import { Database } from '../src/database.js';

describe('runtime-config', () => {
  describe('resolvePort', () => {
    it('prefers PORT over API_PORT and defaults to 3000 when unset or blank', () => {
      expect(resolvePort({ PORT: '8080', API_PORT: '3001' })).toBe(8080);
      expect(resolvePort({ PORT: '   ', API_PORT: '4000' })).toBe(4000);
      expect(resolvePort({ PORT: '', API_PORT: '  ' })).toBe(3000);
      expect(resolvePort({})).toBe(3000);
    });

    it('accepts valid port boundaries 1 and 65535', () => {
      expect(resolvePort({ PORT: '1' })).toBe(1);
      expect(resolvePort({ API_PORT: '65535' })).toBe(65535);
    });

    it.each(['0', '-1', '65536', '3000.5', '3000px', 'abc'])(
      'rejects invalid port %s',
      (badPort) => {
        expect(() => resolvePort({ PORT: badPort })).toThrow(/port/i);
        expect(() => resolvePort({ API_PORT: badPort })).toThrow(/port/i);
      },
    );
  });

  describe('resolveBindHost', () => {
    it('uses trimmed BIND_HOST when set', () => {
      expect(resolveBindHost({ BIND_HOST: ' 0.0.0.0 ' })).toBe('0.0.0.0');
      expect(resolveBindHost({ BIND_HOST: '127.0.0.1', NODE_ENV: 'production' })).toBe('127.0.0.1');
    });

    it('defaults to 0.0.0.0 in production or when PORT is set, and 127.0.0.1 locally', () => {
      expect(resolveBindHost({ NODE_ENV: 'production' })).toBe('0.0.0.0');
      expect(resolveBindHost({ PORT: '8080' })).toBe('0.0.0.0');
      expect(resolveBindHost({ PORT: '   ', NODE_ENV: 'development' })).toBe('127.0.0.1');
      expect(resolveBindHost({})).toBe('127.0.0.1');
    });
  });

  describe('resolveTrustProxy', () => {
    it('defaults to false when unset, blank, 0, or false', () => {
      expect(resolveTrustProxy({})).toBe(false);
      expect(resolveTrustProxy({ TRUST_PROXY_HOPS: '   ' })).toBe(false);
      expect(resolveTrustProxy({ TRUST_PROXY_HOPS: '0' })).toBe(false);
      expect(resolveTrustProxy({ TRUST_PROXY_HOPS: 'false' })).toBe(false);
    });

    it('accepts integer hop counts from 1 to 5', () => {
      expect(resolveTrustProxy({ TRUST_PROXY_HOPS: '1' })).toBe(1);
      expect(resolveTrustProxy({ TRUST_PROXY_HOPS: '2' })).toBe(2);
      expect(resolveTrustProxy({ TRUST_PROXY_HOPS: '5' })).toBe(5);
    });

    it.each(['-1', '6', '1.5', 'true', 'abc'])(
      'rejects invalid TRUST_PROXY_HOPS %s',
      (badValue) => {
        expect(() => resolveTrustProxy({ TRUST_PROXY_HOPS: badValue })).toThrow(
          /TRUST_PROXY_HOPS/i,
        );
      },
    );
  });

  describe('resolveDbPoolMax', () => {
    it('defaults to 8 when unset or blank and parses positive integers', () => {
      expect(resolveDbPoolMax({})).toBe(8);
      expect(resolveDbPoolMax({ DB_POOL_MAX: '   ' })).toBe(8);
      expect(resolveDbPoolMax({ DB_POOL_MAX: '1' })).toBe(1);
      expect(resolveDbPoolMax({ DB_POOL_MAX: '5' })).toBe(5);
    });

    it.each(['0', '-3', '2.5', 'abc'])('rejects invalid DB_POOL_MAX %s', (badValue) => {
      expect(() => resolveDbPoolMax({ DB_POOL_MAX: badValue })).toThrow(/DB_POOL_MAX/i);
    });
  });
});

describe('container root detection and Database pool resilience', () => {
  it('resolves repository root in a container layout without AGENTS.md', () => {
    const containerRoot = mkdtempSync(resolve(tmpdir(), 'vivu-container-'));
    try {
      mkdirSync(resolve(containerRoot, 'apps/api'), { recursive: true });
      writeFileSync(resolve(containerRoot, 'package.json'), '{"name":"vivu"}');
      writeFileSync(resolve(containerRoot, 'apps/api/package.json'), '{"name":"@vivu/api"}');
      const output = execFileSync(
        process.execPath,
        [
          '--experimental-strip-types',
          '--input-type=module',
          '-e',
          `const { ROOT } = await import(${JSON.stringify(pathToFileURL(resolve(ROOT, 'apps/api/src/config.ts')).href)}); console.log(ROOT);`,
        ],
        { cwd: containerRoot, encoding: 'utf8' },
      ).trim();
      expect(output).toBe(containerRoot);
    } finally {
      rmSync(containerRoot, { recursive: true, force: true });
    }
  });

  it('configures bounded pool options and logs idle pool errors without throwing', async () => {
    const previous = process.env.DB_POOL_MAX;
    process.env.DB_POOL_MAX = '5';
    const db = new Database();
    try {
      expect(db.pool.options.max).toBe(5);
      expect(db.pool.options.connectionTimeoutMillis).toBe(10_000);
      expect(db.pool.options.idleTimeoutMillis).toBe(30_000);
      const errorSpy = jest.spyOn((db as any).logger, 'error').mockImplementation(() => undefined);
      expect(() => db.pool.emit('error', new Error('terminating connection'))).not.toThrow();
      expect(errorSpy).toHaveBeenCalledWith('Idle PostgreSQL client error: terminating connection');
      errorSpy.mockRestore();
    } finally {
      if (previous === undefined) delete process.env.DB_POOL_MAX;
      else process.env.DB_POOL_MAX = previous;
      await db.onModuleDestroy();
    }
  });
});
