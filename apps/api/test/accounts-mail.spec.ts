import { it, expect, jest } from '@jest/globals';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import nodemailer from 'nodemailer';
import { PreviewMailer, GmailMailer } from '../src/accounts/mail.js';

async function removeMailFixture(folder: string) {
  if (!folder.startsWith(resolve(tmpdir(), 'vivu-mail-test-')))
    throw new Error('Unsafe preview fixture path');
  await rm(folder, { recursive: true });
}
it('keeps development mail in a private local artifact and forbids production preview', async () => {
  const folder = await mkdtemp(resolve(tmpdir(), 'vivu-mail-test-'));
  try {
    expect(() => new PreviewMailer(folder, true)).toThrow();
    await new PreviewMailer(folder, false).send({
      email: 'fixture@example.com',
      code: '123456',
      expiresAt: new Date(Date.now() + 600000),
    });
    const files = await readdir(folder);
    expect(files).toHaveLength(1);
    expect(files[0]).not.toContain('fixture@example.com');
    const message = JSON.parse(await readFile(resolve(folder, files[0]), 'utf8'));
    expect(message).toMatchObject({ email: 'fixture@example.com', code: '123456', preview: true });
  } finally {
    await removeMailFixture(folder);
  }
});
it('uses the owner Gmail sender, requires recipient acceptance and sanitizes transport errors', async () => {
  let accepted = true,
    shouldFail = false;
  const sent: Record<string, unknown>[] = [];
  const transport = jest.spyOn(nodemailer, 'createTransport').mockImplementation((() => ({
    async sendMail(message: Record<string, unknown>) {
      sent.push(message);
      if (shouldFail) throw new Error('fixture-secret-must-not-escape');
      return { accepted: accepted ? [message.to] : [] };
    },
  })) as never);
  try {
    const mailer = new GmailMailer({
      GMAIL: 'owner-fixture@gmail.com',
      GMAIL_PASSWORD: 'abcd efgh ijkl mnop',
    });
    const mail = {
      email: 'recipient@example.com',
      code: '123456',
      expiresAt: new Date(Date.now() + 600000),
    };
    await mailer.send(mail);
    expect(sent[0]).toMatchObject({ from: 'owner-fixture@gmail.com', to: 'recipient@example.com' });
    accepted = false;
    await expect(mailer.send(mail)).rejects.toThrow('Email transport unavailable');
    shouldFail = true;
    await expect(mailer.send(mail)).rejects.toThrow('Email transport unavailable');
    expect(() => new GmailMailer({})).toThrow();
  } finally {
    transport.mockRestore();
  }
});
