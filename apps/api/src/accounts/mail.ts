import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { isEmail } from 'class-validator';
import { digest } from './repository.js';
import type { VerificationMailer, VerificationMail } from './verification.js';

export class PreviewMailer implements VerificationMailer {
  constructor(
    private readonly folder: string,
    production: boolean,
  ) {
    if (production) throw new Error('Mail preview is forbidden in production.');
  }
  async send(message: VerificationMail) {
    await mkdir(this.folder, { recursive: true });
    const name = `${digest(message.email)}-${message.expiresAt.getTime()}-${randomUUID()}.json`;
    await writeFile(
      resolve(this.folder, name),
      JSON.stringify({ ...message, preview: true, expiresAt: message.expiresAt.toISOString() }),
      { encoding: 'utf8', mode: 0o600, flag: 'wx' },
    );
  }
}
export class GmailMailer implements VerificationMailer {
  private readonly transport: Transporter;
  private readonly sender: string;
  constructor(environment: Record<string, string | undefined> = process.env) {
    this.sender = (environment.GMAIL || environment.SMTP_USER || '').trim();
    const password = (environment.GMAIL_PASSWORD || environment.SMTP_APP_PASSWORD || '').replace(
      /\s/g,
      '',
    );
    const oauth =
      environment.SMTP_CLIENT_ID &&
      environment.SMTP_CLIENT_SECRET &&
      environment.SMTP_REFRESH_TOKEN;
    if (!isEmail(this.sender) || (!password && !oauth))
      throw new Error('Gmail sender and owner-controlled credentials are required.');
    const auth = oauth
      ? {
          type: 'OAuth2' as const,
          user: this.sender,
          clientId: environment.SMTP_CLIENT_ID,
          clientSecret: environment.SMTP_CLIENT_SECRET,
          refreshToken: environment.SMTP_REFRESH_TOKEN,
        }
      : { user: this.sender, pass: password };
    this.transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
  }
  async send(message: VerificationMail) {
    try {
      const result = await this.transport.sendMail({
        from: this.sender,
        to: message.email,
        subject: 'Verify your ViVu email',
        text: `Your ViVu verification code is ${message.code}.\n\nIt expires at ${message.expiresAt.toISOString()}. If you did not request this account, ignore this message.`,
      });
      if (
        !result.accepted?.some(
          (recipient: string | { address: string }) =>
            (typeof recipient === 'string' ? recipient : recipient.address).toLowerCase() ===
            message.email.toLowerCase(),
        )
      )
        throw new Error('Recipient not accepted');
    } catch {
      throw new Error('Email transport unavailable');
    }
  }
}
