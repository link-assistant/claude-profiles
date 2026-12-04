#!/usr/bin/env node

/** Version using the installed Changesets CLI, then synchronize lock metadata. */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

try {
  execFileSync('npm', ['exec', '--', 'changeset', 'version'], { stdio: 'inherit' });
  // Changesets updates package.json but does not update npm's root lock metadata.
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  lock.version = version;
  lock.packages[''].version = version;
  writeFileSync('package-lock.json', `${JSON.stringify(lock, null, 2)}\n`);
  console.log(`Versioned package and lockfile: ${version}`);
} catch (error) {
  console.error('Error during version bump:', error.message);
  if (process.env.DEBUG) console.error(error.stack);
  process.exitCode = 1;
}
