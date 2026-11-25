import { it, expect } from '@jest/globals';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  copyFileSync,
  existsSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { ROOT } from '../src/config.js';

function fixture(work: (folder: string) => void) {
  const folder = mkdtempSync(resolve(tmpdir(), 'vivu-env-'));
  try {
    writeFileSync(resolve(folder, 'AGENTS.md'), 'fixture root');
    work(folder);
  } finally {
    rmSync(folder, { recursive: true });
  }
}
for (const [kind, source] of [
  ['API', 'apps/api/src/config.ts'],
  ['scripts', 'apps/api/scripts/environment.cjs'],
]) {
  it(`${kind} reads only root .env and preserves explicit process values`, () =>
    fixture((folder) => {
      writeFileSync(resolve(folder, '.env'), 'VIVU_ENV_TEST=primary\n');
      writeFileSync(resolve(folder, '.env.rebuild'), 'VIVU_ENV_TEST=obsolete\n');
      const environment = { ...process.env };
      delete environment.VIVU_ENV_TEST;
      let load: string;
      if (kind === 'scripts') {
        const target = resolve(folder, 'apps/api/scripts');
        mkdirSync(target, { recursive: true });
        copyFileSync(resolve(ROOT, source), resolve(target, 'environment.cjs'));
        load = `require(${JSON.stringify(resolve(target, 'environment.cjs'))});`;
      } else load = `await import(${JSON.stringify(pathToFileURL(resolve(ROOT, source)).href)});`;
      const command = load + 'console.log(process.env.VIVU_ENV_TEST);';
      const flags = kind === 'API' ? ['--experimental-strip-types', '--input-type=module'] : [];
      const read = (env: NodeJS.ProcessEnv) =>
        execFileSync(process.execPath, [...flags, '-e', command], {
          cwd: folder,
          env,
          encoding: 'utf8',
        }).trim();
      expect(read(environment)).toBe('primary');
      expect(read({ ...environment, VIVU_ENV_TEST: 'terminal' })).toBe('terminal');
    }));
}
it('account initialization preserves an existing .env without creating a second environment file', () =>
  fixture((folder) => {
    mkdirSync(resolve(folder, 'tools'));
    copyFileSync(
      resolve(ROOT, 'tools/init_accounts.cjs'),
      resolve(folder, 'tools/init_accounts.cjs'),
    );
    const original = 'OWNER_VALUE=preserve-this-value\n';
    writeFileSync(resolve(folder, '.env'), original);
    execFileSync(process.execPath, [resolve(folder, 'tools/init_accounts.cjs')], { cwd: folder });
    expect(readFileSync(resolve(folder, '.env'), 'utf8')).toBe(original);
    expect(existsSync(resolve(folder, '.env.rebuild'))).toBe(false);
  }));
it('browser configuration gets the isolated browser database from the single .env', () =>
  fixture((folder) => {
    writeFileSync(
      resolve(folder, '.env'),
      'BROWSER_DATABASE_URL=postgresql://fixture:fixture@127.0.0.1:1/vivu_rebuild_browser\n',
    );
    const environment = { ...process.env };
    delete environment.BROWSER_DATABASE_URL;
    const command = `await import(${JSON.stringify(pathToFileURL(resolve(ROOT, 'playwright.config.ts')).href)});console.log('configured');`;
    const output = execFileSync(
      process.execPath,
      ['--experimental-strip-types', '--input-type=module', '-e', command],
      { cwd: folder, env: environment, encoding: 'utf8' },
    );
    expect(output.trim()).toBe('configured');
  }));
