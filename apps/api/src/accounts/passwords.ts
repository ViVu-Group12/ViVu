import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { AccountError } from './errors.js';

const cost = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
let active = 0;
const dummy = `scrypt$1$131072$8$1$${'00'.repeat(16)}$${'00'.repeat(64)}`;
const encoding = /^scrypt\$1\$131072\$8\$1\$([a-f0-9]{32})\$([a-f0-9]{128})$/;

async function derive(password: string, salt: Buffer) {
  if (active >= 2)
    throw new AccountError(
      503,
      'AUTH_BUSY',
      'Sign-in is temporarily busy. Please try again.',
      undefined,
      1,
    );
  active++;
  try {
    return await new Promise<Buffer>((resolve, reject) =>
      scrypt(password, salt, 64, cost, (error, key) => (error ? reject(error) : resolve(key))),
    );
  } finally {
    active--;
  }
}
export class Passwords {
  async hash(password: string) {
    const salt = randomBytes(16),
      key = await derive(password, salt);
    return `scrypt$1$131072$8$1$${salt.toString('hex')}$${key.toString('hex')}`;
  }
  async verify(password: string, encoded: string | null) {
    const match = encoding.exec(encoded ?? '');
    const selected = match ?? encoding.exec(dummy)!;
    const actual = await derive(password, Buffer.from(selected[1], 'hex'));
    const equal = timingSafeEqual(actual, Buffer.from(selected[2], 'hex'));
    return Boolean(match && equal);
  }
}
