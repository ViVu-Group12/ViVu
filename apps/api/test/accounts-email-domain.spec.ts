import { describe, it, expect } from '@jest/globals';
import { EmailDomainCheck, type MailDns } from '../src/accounts/email-domain.js';

const absent = () => Promise.reject(Object.assign(new Error('fixture'), { code: 'ENODATA' }));
function dns(overrides: Partial<MailDns> = {}): MailDns {
  return { resolveMx: absent, resolve4: absent, resolve6: absent, cancel() {}, ...overrides };
}
describe('US001 pre-send domain policy', () => {
  it.each([
    [
      'nonexistent domain',
      dns({
        resolveMx: async () => {
          throw Object.assign(new Error(), { code: 'ENOTFOUND' });
        },
      }),
    ],
    [
      'null MX',
      dns({
        resolveMx: async () => [{ priority: 0, exchange: '.' }],
        resolve4: async () => ['192.0.2.1'],
      }),
    ],
    [
      'Node null MX representation',
      dns({ resolveMx: async () => [{ priority: 0, exchange: '' }] }),
    ],
    ['no mail route', dns()],
    [
      'unresolvable MX hosts',
      dns({ resolveMx: async () => [{ priority: 10, exchange: 'mx.example.test' }] }),
    ],
  ])('rejects %s with an email field warning', async (_name, resolver) => {
    await expect(
      new EmailDomainCheck(() => resolver).check('person@example.test'),
    ).rejects.toMatchObject({
      status: 400,
      response: { code: 'EMAIL_DOMAIN_INVALID', fieldErrors: { email: expect.any(String) } },
    });
  });
  it.each(['ETIMEOUT', 'ESERVFAIL', 'EREFUSED'])(
    'returns retryable failure for %s',
    async (code) => {
      const resolver = dns({
        resolveMx: async () => {
          throw Object.assign(new Error('private DNS detail'), { code });
        },
      });
      await expect(
        new EmailDomainCheck(() => resolver).check('person@example.test'),
      ).rejects.toMatchObject({ status: 503, response: { code: 'EMAIL_DOMAIN_UNAVAILABLE' } });
    },
  );
  it('accepts a reachable MX and looks up only domain/hosts, never the mailbox', async () => {
    const queries: string[] = [];
    const resolver = dns({
      resolveMx: async (domain) => {
        queries.push(domain);
        return [{ priority: 10, exchange: 'mx.example.test' }];
      },
      resolve4: async (host) => {
        queries.push(host);
        return ['192.0.2.1'];
      },
    });
    await expect(
      new EmailDomainCheck(() => resolver).check('person@example.test'),
    ).resolves.toBeUndefined();
    expect(queries).toEqual(['example.test', 'mx.example.test']);
  });
  it('allows implicit MX through IPv6 when MX and IPv4 are absent', async () => {
    await expect(
      new EmailDomainCheck(() => dns({ resolve6: async () => ['2001:db8::1'] })).check(
        'person@example.test',
      ),
    ).resolves.toBeUndefined();
  });
  it('accepts another usable MX even when one host has a temporary failure', async () => {
    const resolver = dns({
      resolveMx: async () => [
        { priority: 10, exchange: 'broken.test' },
        { priority: 20, exchange: 'working.test' },
      ],
      resolve4: async (host) => {
        if (host === 'working.test') return ['192.0.2.1'];
        throw Object.assign(new Error(), { code: 'ETIMEOUT' });
      },
    });
    await expect(
      new EmailDomainCheck(() => resolver).check('person@example.test'),
    ).resolves.toBeUndefined();
  });
  it('bounds a stalled DNS check and cancels outstanding lookups', async () => {
    let cancelled = false;
    const resolver = dns({
      resolveMx: () => new Promise(() => {}),
      cancel() {
        cancelled = true;
      },
    });
    await expect(
      new EmailDomainCheck(() => resolver).check('person@example.test'),
    ).rejects.toMatchObject({ status: 503 });
    expect(cancelled).toBe(true);
  }, 10000);
  it('does not mislabel an uncertain address lookup as a nonexistent domain', async () => {
    await expect(
      new EmailDomainCheck(() =>
        dns({
          resolve4: async () => {
            throw Object.assign(new Error(), { code: 'ETIMEOUT' });
          },
        }),
      ).check('person@example.test'),
    ).rejects.toMatchObject({ status: 503 });
  });
});
