const { existsSync, readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { parseEnv } = require('node:util');
const root = resolve(__dirname, '../../..');
const environmentFile = resolve(root, '.env');
const values = existsSync(environmentFile) ? parseEnv(readFileSync(environmentFile, 'utf8')) : {};
for (const [key, value] of Object.entries(values))
  if (process.env[key] === undefined) process.env[key] = value;
module.exports = { root };
