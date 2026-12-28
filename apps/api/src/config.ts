import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { parseEnv } from 'node:util';

function findRoot() {
  let directory = process.cwd();
  while (!existsSync(resolve(directory, 'AGENTS.md'))) {
    const parent = dirname(directory);
    if (parent === directory) throw new Error('Run ViVu inside its repository.');
    directory = parent;
  }
  return directory;
}
export const ROOT = findRoot();
const environmentFile = resolve(ROOT, '.env');
const files = existsSync(environmentFile) ? parseEnv(readFileSync(environmentFile, 'utf8')) : {};
for (const [key, value] of Object.entries(files))
  if (process.env[key] === undefined) process.env[key] = value;

export function reviewSummarySettings() {
  return {
    model:
      process.env.VIVU_REVIEW_SUMMARY_MODEL?.trim() ||
      process.env.OPENAI_MODEL?.trim() ||
      'gpt-5.4-mini',
    key: process.env.OPENAI_API_KEY?.trim(),
  };
}

export function settings() {
  const origin = process.env.APP_ORIGIN ?? 'http://127.0.0.1:5173';
  if (new URL(origin).origin !== origin || !/^https?:/.test(origin))
    throw new Error('APP_ORIGIN must be an exact HTTP(S) origin.');
  const production = process.env.NODE_ENV === 'production';
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('AUTH_SECRET must contain at least 32 characters.');
  if (production && !origin.startsWith('https://')) throw new Error('Production requires HTTPS.');
  const requested = process.env.MAIL_MODE || 'auto';
  const mailMode =
    requested === 'auto'
      ? process.env.GMAIL || process.env.SMTP_USER
        ? 'gmail'
        : 'preview'
      : requested;
  if (!['gmail', 'preview'].includes(mailMode) || (production && mailMode !== 'gmail'))
    throw new Error('Invalid mail mode; production requires Gmail.');
  return {
    origin,
    production,
    secret,
    mailMode: mailMode as 'gmail' | 'preview',
    port: Number(process.env.API_PORT || 3000),
    databaseUrl: process.env.DATABASE_URL,
  };
}
