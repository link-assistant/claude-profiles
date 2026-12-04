#!/usr/bin/env node

// Node 24 and npm 11 support npm OIDC trusted publishing. Bound the npm major
// so a future npm release cannot silently require a newer Node version.
import { execFileSync } from 'node:child_process';

try {
  execFileSync('npm', ['install', '--global', 'npm@11'], { stdio: 'inherit' });
  execFileSync('npm', ['--version'], { stdio: 'inherit' });
} catch (error) {
  console.error('Error updating npm:', error.message);
  process.exitCode = 1;
}
