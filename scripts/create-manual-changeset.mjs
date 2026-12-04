#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';

try {
  const { values } = parseArgs({ options: {
    'bump-type': { type: 'string', default: process.env.BUMP_TYPE || '' },
    description: { type: 'string', default: process.env.DESCRIPTION || '' },
  } });
  const bumpType = values['bump-type'];
  if (!['major', 'minor', 'patch'].includes(bumpType)) {
    throw new Error('--bump-type must be major, minor, or patch');
  }
  const { name } = JSON.parse(readFileSync('package.json', 'utf8'));
  const file = `.changeset/manual-release-${randomBytes(4).toString('hex')}.md`;
  writeFileSync(file, `---\n${JSON.stringify(name)}: ${bumpType}\n---\n\n${values.description || `Manual ${bumpType} release`}\n`);
  console.log(`Created changeset: ${file}`);
} catch (error) {
  console.error('Error creating changeset:', error.message);
  if (process.env.DEBUG) console.error(error.stack);
  process.exitCode = 1;
}
