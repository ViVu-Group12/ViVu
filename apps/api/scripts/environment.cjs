const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { parseEnv } = require('node:util');
const root = resolve(__dirname, '../../..');
const values = {};
for (const name of ['.env', '.env.rebuild']) {
  const path = resolve(root, name);
  if (existsSync(path)) Object.assign(values, parseEnv(readFileSync(path, 'utf8')));
}
for (const [key,value] of Object.entries(values)) if (process.env[key] === undefined) process.env[key] = value;
module.exports = { root };
