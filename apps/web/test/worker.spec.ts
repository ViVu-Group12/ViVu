// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import worker, { handleRequest, type WorkerEnv } from '../src/worker';

function makeAssets() {
  return {
    fetch: vi.fn(async () => new Response('<html>SPA</html>', { status: 200 })),
  };
}

describe('Cloudflare Worker static assets + /api proxy', () => {
  it('delegates non-API paths directly to ASSETS binding', async () => {
    const assets = makeAssets();
    const fetchMock = vi.fn();
    const request = new Request('https://vivu-staging.example.workers.dev/trips');

    const response = await handleRequest(
      request,
      { ASSETS: assets, API_ORIGIN: 'https://vivu-api.a.run.app' },
      fetchMock as unknown as typeof fetch,
    );

    expect(assets.fetch).toHaveBeenCalledWith(request);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await response.text()).toBe('<html>SPA</html>');
  });

  it('proxies /api/* with cookies, Origin, X-Vivu-Request, spoof-proof client IP, and manual redirects', async () => {
    const assets = makeAssets();
    const upstreamHeaders = new Headers({
      'Content-Type': 'application/json',
      Location: 'https://accounts.google.com/o/oauth2/v2/auth?state=abc',
    });
    upstreamHeaders.append(
      'Set-Cookie',
      'vivu.sid=tok1; Path=/api; HttpOnly; SameSite=Lax; Secure',
    );
    upstreamHeaders.append(
      'Set-Cookie',
      'vivu.google.abc=bind; Path=/api/v1/auth/google; HttpOnly',
    );

    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 302, headers: upstreamHeaders }),
    );
    const request = new Request(
      'https://vivu-staging.example.workers.dev/api/v1/auth/google/start?next=%2Ftrips',
      {
        method: 'POST',
        headers: {
          Host: 'vivu-staging.example.workers.dev',
          Origin: 'https://vivu-staging.example.workers.dev',
          Cookie: 'vivu.sid=existing; vivu.signup=proof',
          'X-Vivu-Request': '1',
          'Content-Type': 'application/json',
          'X-Forwarded-For': '1.2.3.4, spoofed',
          'CF-Connecting-IP': '203.0.113.42',
        },
        body: JSON.stringify({ rememberMe: true }),
      },
    );

    const response = await handleRequest(
      request,
      { ASSETS: assets, API_ORIGIN: 'https://vivu-api.a.run.app' },
      fetchMock as unknown as typeof fetch,
    );

    expect(assets.fetch).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [upstreamUrl, init] = fetchMock.mock.calls[0]!;
    expect(upstreamUrl).toBe('https://vivu-api.a.run.app/api/v1/auth/google/start?next=%2Ftrips');
    expect(init?.method).toBe('POST');
    expect(init?.redirect).toBe('manual');

    const sentHeaders = new Headers(init?.headers);
    expect(sentHeaders.get('host')).toBeNull();
    expect(sentHeaders.get('origin')).toBe('https://vivu-staging.example.workers.dev');
    expect(sentHeaders.get('cookie')).toBe('vivu.sid=existing; vivu.signup=proof');
    expect(sentHeaders.get('x-vivu-request')).toBe('1');
    expect(sentHeaders.get('x-forwarded-for')).toBe('203.0.113.42');
    expect(sentHeaders.get('x-forwarded-host')).toBe('vivu-staging.example.workers.dev');
    expect(sentHeaders.get('x-forwarded-proto')).toBe('https');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth?state=abc',
    );
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.getSetCookie()).toHaveLength(2);
  });

  it('strips untrusted X-Forwarded-For when CF-Connecting-IP is absent', async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () =>
        new Response('{"status":"ok"}', {
          status: 200,
          headers: { 'Cache-Control': 'no-store' },
        }),
    );
    const request = new Request('https://vivu.example.workers.dev/api/health', {
      headers: { 'X-Forwarded-For': '10.0.0.1' },
    });

    await handleRequest(
      request,
      { ASSETS: makeAssets(), API_ORIGIN: 'https://vivu-api.a.run.app' },
      fetchMock as unknown as typeof fetch,
    );

    const [, init] = fetchMock.mock.calls[0]!;
    expect(new Headers(init?.headers).get('x-forwarded-for')).toBeNull();
    expect(init?.body).toBeUndefined();
  });

  it.each([
    undefined,
    '',
    '   ',
    'not-a-url',
    'javascript:alert(1)',
    'https://api.example.com/path',
  ])('returns sanitized 502 JSON when API_ORIGIN is missing or invalid (%s)', async (badOrigin) => {
    const fetchMock = vi.fn();
    const env: WorkerEnv = { ASSETS: makeAssets(), API_ORIGIN: badOrigin };
    const response = await handleRequest(
      new Request('https://vivu.example.workers.dev/api/health'),
      env,
      fetchMock as unknown as typeof fetch,
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.status).toBe(502);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      code: 'UPSTREAM_UNCONFIGURED',
      message: 'The service is temporarily unavailable.',
    });
  });

  it('returns sanitized 502 JSON without leaking upstream host on network error', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('connect ECONNREFUSED vivu-api-secret.a.run.app');
    });
    const response = await handleRequest(
      new Request('https://vivu.example.workers.dev/api/health'),
      { ASSETS: makeAssets(), API_ORIGIN: 'https://vivu-api-secret.a.run.app' },
      fetchMock as unknown as typeof fetch,
    );

    expect(response.status).toBe(502);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = await response.json();
    expect(body).toEqual({
      code: 'UPSTREAM_UNAVAILABLE',
      message: 'The service is temporarily unavailable.',
    });
    expect(JSON.stringify(body)).not.toContain('run.app');
  });

  it('exposes default fetch export compatible with Cloudflare Workers runtime', async () => {
    const assets = makeAssets();
    const response = await worker.fetch(new Request('https://vivu.example.workers.dev/'), {
      ASSETS: assets,
      API_ORIGIN: 'https://vivu-api.a.run.app',
    });
    expect(response.status).toBe(200);
    expect(assets.fetch).toHaveBeenCalledTimes(1);
  });

  it('forwards multipart/form-data uploads and binary attachment downloads with security headers intact', async () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploadFetch = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ evidenceId: 'ev-1' }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        }),
    );

    const boundary = '----vivuBoundary123';
    const uploadReq = new Request(
      'https://vivu-staging.example.workers.dev/api/discovery/dragon-bridge/review-evidence',
      {
        method: 'POST',
        headers: {
          Origin: 'https://vivu-staging.example.workers.dev',
          'X-Vivu-Request': '1',
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
        },
        body: pngBytes,
      },
    );

    const uploadRes = await handleRequest(
      uploadReq,
      { ASSETS: makeAssets(), API_ORIGIN: 'https://vivu-api.a.run.app' },
      uploadFetch as unknown as typeof fetch,
    );

    expect(uploadRes.status).toBe(201);
    const [, uploadInit] = uploadFetch.mock.calls[0]!;
    const uploadHeaders = new Headers(uploadInit?.headers);
    expect(uploadHeaders.get('content-type')).toBe(`multipart/form-data; boundary=${boundary}`);
    expect(uploadInit?.body).toBeDefined();

    const downloadFetch = vi.fn<typeof fetch>(
      async () =>
        new Response(pngBytes, {
          status: 200,
          headers: {
            'Content-Type': 'image/png',
            'Content-Disposition': 'inline; filename="photo.png"',
            'Content-Security-Policy': "default-src 'none'",
            'X-Content-Type-Options': 'nosniff',
          },
        }),
    );

    const downloadRes = await handleRequest(
      new Request(
        'https://vivu-staging.example.workers.dev/api/discovery/dragon-bridge/reviews/rev-1/attachments/att-1',
      ),
      { ASSETS: makeAssets(), API_ORIGIN: 'https://vivu-api.a.run.app' },
      downloadFetch as unknown as typeof fetch,
    );

    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers.get('content-type')).toBe('image/png');
    expect(downloadRes.headers.get('content-disposition')).toBe('inline; filename="photo.png"');
    expect(downloadRes.headers.get('content-security-policy')).toBe("default-src 'none'");
    expect(downloadRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(downloadRes.headers.get('cache-control')).toBe('no-store');
    expect(new Uint8Array(await downloadRes.arrayBuffer())).toEqual(pngBytes);
  });
});
