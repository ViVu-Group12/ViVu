import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const DEFAULT_PORT = 3000;
const DEFAULT_DB_POOL_MAX = 8;
const MAX_PORT = 65535;
const MAX_TRUST_PROXY_HOPS = 5;

function parseBoundedInt(raw: string, name: string, min: number, max?: number): number {
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid ${name}: "${raw}". Expected an integer.`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || (max !== undefined && value > max)) {
    const bounds = max !== undefined ? `${min}..${max}` : `>= ${min}`;
    throw new Error(`Invalid ${name}: "${raw}". Expected an integer in ${bounds}.`);
  }
  return value;
}

export function resolvePort(env: NodeJS.ProcessEnv = process.env): number {
  const portRaw = env.PORT?.trim();
  if (portRaw) return parseBoundedInt(portRaw, 'PORT', 1, MAX_PORT);

  const apiPortRaw = env.API_PORT?.trim();
  if (apiPortRaw) return parseBoundedInt(apiPortRaw, 'API_PORT', 1, MAX_PORT);

  return DEFAULT_PORT;
}

export function resolveBindHost(env: NodeJS.ProcessEnv = process.env): string {
  const explicit = env.BIND_HOST?.trim();
  if (explicit) return explicit;
  if (env.NODE_ENV === 'production' || Boolean(env.PORT?.trim())) return '0.0.0.0';
  return '127.0.0.1';
}

export function resolveTrustProxy(env: NodeJS.ProcessEnv = process.env): false | number {
  const raw = env.TRUST_PROXY_HOPS?.trim();
  if (!raw || raw === '0' || raw === 'false') return false;
  return parseBoundedInt(raw, 'TRUST_PROXY_HOPS', 1, MAX_TRUST_PROXY_HOPS);
}

export function resolveDbPoolMax(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.DB_POOL_MAX?.trim();
  if (!raw) return DEFAULT_DB_POOL_MAX;
  return parseBoundedInt(raw, 'DB_POOL_MAX', 1);
}

function isWorkspaceRoot(directory: string) {
  return (
    existsSync(resolve(directory, 'AGENTS.md')) ||
    (existsSync(resolve(directory, 'package.json')) &&
      existsSync(resolve(directory, 'apps/api/package.json')))
  );
}

function findRoot() {
  let directory = process.cwd();
  while (!isWorkspaceRoot(directory)) {
    const parent = dirname(directory);
    if (parent === directory) return resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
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
    port: resolvePort(process.env),
    host: resolveBindHost(process.env),
    trustProxy: resolveTrustProxy(process.env),
    databaseUrl: process.env.DATABASE_URL,
  };
}
