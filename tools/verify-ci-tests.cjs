'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vivu-ci-tests-'));

function runSuite(label, args, reportPath) {
  const result =
    process.platform === 'win32'
      ? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', npmCmd, ...args], {
          stdio: 'inherit',
          env: process.env,
        })
      : spawnSync(npmCmd, args, {
          stdio: 'inherit',
          env: process.env,
        });

  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  if (!fs.existsSync(reportPath)) {
    console.error(`[verify-ci-tests] Missing JSON test report for ${label}: ${reportPath}`);
    process.exit(1);
  }

  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const total = Number(report.numTotalTests ?? 0);
  const failed = Number(report.numFailedTests ?? 0);
  const pending = Number(report.numPendingTests ?? 0);
  const todo = Number(report.numTodoTests ?? 0);

  console.log(
    `[verify-ci-tests] ${label}: total=${total} passed=${report.numPassedTests ?? 0} failed=${failed} skipped=${pending} todo=${todo}`,
  );

  if (!report.success || failed > 0) {
    console.error(`[verify-ci-tests] ${label} reported failing tests.`);
    process.exit(1);
  }
  if (total <= 0) {
    console.error(`[verify-ci-tests] ${label} ran 0 tests.`);
    process.exit(1);
  }
  if (pending > 0) {
    console.error(
      `[verify-ci-tests] ${label} skipped ${pending} test(s). CI requires 0 skipped tests.`,
    );
    process.exit(1);
  }
}

try {
  const apiReport = path.join(tmpDir, 'api-jest.json');
  const webReport = path.join(tmpDir, 'web-vitest.json');

  runSuite('api (Jest)', ['test', '-w', '@vivu/api', '--', '--json', `--outputFile=${apiReport}`], apiReport);
  runSuite(
    'web (Vitest)',
    [
      'test',
      '-w',
      '@vivu/web',
      '--',
      '--reporter=default',
      '--reporter=json',
      `--outputFile=${webReport}`,
    ],
    webReport,
  );
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
