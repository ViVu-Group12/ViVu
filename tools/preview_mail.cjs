const { readdir, readFile } = require('node:fs/promises');
const { resolve } = require('node:path');
const { createHash } = require('node:crypto');
async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email.includes('@')) throw new Error('Supply your explicitly selected development recipient email.');
  const folder = resolve(__dirname, '../.local/account-rebuild/mail'), prefix = createHash('sha256').update(email).digest('hex');
  const files = (await readdir(folder)).filter(name => name.startsWith(prefix + '-') && name.endsWith('.json')).sort();
  if (!files.length) throw new Error('No development preview exists for this recipient.');
  const message = JSON.parse(await readFile(resolve(folder, files.at(-1)), 'utf8'));
  if (!message.preview || message.email !== email || new Date(message.expiresAt) <= new Date()) throw new Error('The latest preview is unavailable or expired; request another code.');
  console.log(message.code);
}
main().catch(error => { console.error(error.code === 'ENOENT' ? 'No preview inbox exists yet.' : error.message); process.exitCode = 1; });
