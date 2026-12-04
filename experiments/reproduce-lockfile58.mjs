// Compare the lockfile rejected by CI's npm 10 with the repaired lockfile.
// Uses two disposable dry-run fixtures and never changes installed dependencies.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const before = 'a5bb9e4819032edcfaa1ec39a7471c46ca296c78';
const dir = mkdtempSync(join(tmpdir(), 'claude-lockfile-'));
try {
  writeFileSync(join(dir, 'package.json'), readFileSync('package.json'));
  for (const original of [true, false]) {
    writeFileSync(join(dir, 'package-lock.json'), original
      ? execFileSync('git', ['show', `${before}:package-lock.json`])
      : readFileSync('package-lock.json'));
    const result = spawnSync('npx', ['--yes', '--package', 'npm@10.8.2', 'npm', 'ci',
      '--dry-run', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: dir, encoding: 'utf8' });
    if (original) {
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /Invalid: lock file's @types\/node@12\.20\.55/);
      console.log('Before: npm 10 rejects the conflicting Node type dependencies.');
    } else {
      assert.equal(result.status, 0, result.stderr);
      console.log('After: npm 10 accepts the repaired lockfile.');
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
