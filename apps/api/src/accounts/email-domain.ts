import { Resolver } from 'node:dns/promises';
import { AccountError } from './errors.js';

export interface EmailDomainPolicy {
  check(email: string): Promise<void>;
}

export interface MailDns {
  resolveMx(domain: string): Promise<Array<{ priority: number; exchange: string }>>;
  resolve4(domain: string): Promise<string[]>;
  resolve6(domain: string): Promise<string[]>;
  cancel(): void;
}
const invalidDomain = () =>
  new AccountError(
    400,
    'EMAIL_DOMAIN_INVALID',
    'This email domain cannot receive mail. Check your email address.',
    { email: 'Enter an email address with a domain that can receive mail.' },
  );
const unavailableDomain = () =>
  new AccountError(
    503,
    'EMAIL_DOMAIN_UNAVAILABLE',
    'We could not check your email domain right now. Please try again.',
  );
const missing = (error: unknown) =>
  ['ENODATA', 'ENOTFOUND'].includes((error as NodeJS.ErrnoException)?.code || '');

export class EmailDomainCheck implements EmailDomainPolicy {
  constructor(
    private readonly resolver: () => MailDns = () => new Resolver({ timeout: 2000, tries: 1 }),
  ) {}
  async check(email: string): Promise<void> {
    const resolver = this.resolver();
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        this.route(resolver, email.slice(email.lastIndexOf('@') + 1)),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            resolver.cancel();
            reject(unavailableDomain());
          }, 5000);
        }),
      ]);
    } catch (error) {
      if (error instanceof AccountError) throw error;
      throw unavailableDomain();
    } finally {
      if (timer) clearTimeout(timer);
      resolver.cancel();
    }
  }
  private async route(resolver: MailDns, domain: string) {
    let mx: Array<{ priority: number; exchange: string }>;
    try {
      mx = await resolver.resolveMx(domain);
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOTFOUND') throw invalidDomain();
      if (!missing(error)) throw unavailableDomain();
      mx = [];
    }
    // A null MX explicitly refuses mail; do not fall back to the website address.
    if (mx.some((record) => record.exchange === '' || record.exchange === '.'))
      throw invalidDomain();
    const hosts = mx.length ? [...new Set(mx.map((record) => record.exchange))] : [domain];
    const results = await Promise.allSettled(
      hosts.map(async (host) => {
        const addresses = await Promise.allSettled([
          resolver.resolve4(host),
          resolver.resolve6(host),
        ]);
        if (addresses.some((result) => result.status === 'fulfilled' && result.value.length > 0))
          return true;
        if (addresses.some((result) => result.status === 'rejected' && !missing(result.reason)))
          throw unavailableDomain();
        return false;
      }),
    );
    if (results.some((result) => result.status === 'fulfilled' && result.value)) return;
    if (results.some((result) => result.status === 'rejected')) throw unavailableDomain();
    throw invalidDomain();
  }
}
