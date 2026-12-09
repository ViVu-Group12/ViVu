import { Module } from '@nestjs/common';
import { resolve } from 'node:path';
import { Database } from '../database.js';
import { ROOT, settings } from '../config.js';
import { Passwords } from './passwords.js';
import { SessionService } from './sessions.js';
import { VerificationService } from './verification.js';
import type { VerificationMailer } from './verification.js';
import { RegistrationService } from './registration.js';
import { GoogleOidcProvider, GoogleSignIn } from './google.js';
import type { GoogleProvider } from './google.js';
import { GmailMailer, PreviewMailer } from './mail.js';
import { RateLimiter } from './rate-limit.js';
import { AccountsController } from './controller.js';
import { EmailDomainCheck, type EmailDomainPolicy } from './email-domain.js';

export const MAILER = 'VERIFICATION_MAILER',
  GOOGLE_PROVIDER = 'GOOGLE_PROVIDER',
  EMAIL_DOMAIN = 'EMAIL_DOMAIN_POLICY';
@Module({
  controllers: [AccountsController],
  providers: [
    Database,
    Passwords,
    {
      provide: MAILER,
      useFactory: () =>
        settings().mailMode === 'gmail'
          ? new GmailMailer()
          : new PreviewMailer(resolve(ROOT, '.local/account-rebuild/mail'), settings().production),
    },
    {
      provide: GOOGLE_PROVIDER,
      useFactory: () =>
        new GoogleOidcProvider({
          clientId: process.env.GOOGLE_CLIENT_ID || '',
          clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
          redirectUri: `${settings().origin}/api/v1/auth/google/callback`,
        }),
    },
    {
      provide: EMAIL_DOMAIN,
      useFactory: () =>
        settings().mailMode === 'gmail'
          ? new EmailDomainCheck()
          : {
              async check() {
                /* Offline preview never dispatches email. */
              },
            },
    },
    {
      provide: VerificationService,
      inject: [Database, MAILER, EMAIL_DOMAIN],
      useFactory: (db: Database, mailer: VerificationMailer, domain: EmailDomainPolicy) =>
        new VerificationService(db, mailer, settings().secret, domain),
    },
    {
      provide: RegistrationService,
      inject: [Database, Passwords, VerificationService],
      useFactory: (db: Database, passwords: Passwords, verification: VerificationService) =>
        new RegistrationService(db, passwords, verification),
    },
    {
      provide: SessionService,
      inject: [Database, Passwords],
      useFactory: (db: Database, passwords: Passwords) => new SessionService(db, passwords),
    },
    {
      provide: GoogleSignIn,
      inject: [Database, SessionService, GOOGLE_PROVIDER],
      useFactory: (db: Database, sessions: SessionService, provider: GoogleProvider) =>
        new GoogleSignIn(db, sessions, provider, settings().secret),
    },
    {
      provide: RateLimiter,
      inject: [Database],
      useFactory: (db: Database) => new RateLimiter(db, settings().secret),
    },
  ],
  exports: [Database, SessionService, RateLimiter],
})
export class AccountsModule {}
