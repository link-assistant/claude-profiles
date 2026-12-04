#!/usr/bin/env node

/** Create or update changelog-based notes after npm publication is verified. */
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';

try {
  const { values } = parseArgs({ options: {
    'release-version': { type: 'string', default: process.env.VERSION || '' },
    repository: { type: 'string', default: process.env.REPOSITORY || '' },
  } });
  const version = values['release-version'];
  const repository = values.repository;
  if (!version || !repository) throw new Error('--release-version and --repository are required');

  const changelog = readFileSync('CHANGELOG.md', 'utf8');
  const escapedVersion = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const entry = changelog.match(new RegExp(`^## ${escapedVersion}\\s*\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm'));
  const notes = entry?.[1].trim() || `Release ${version}`;
  const tag = `v${version}`;
  // Listing releases distinguishes missing releases from authentication failures.
  const releases = JSON.parse(execFileSync('gh', [
    'api', `repos/${repository}/releases`, '--paginate', '--slurp',
  ], { encoding: 'utf8' })).flat();
  const existing = releases.find((release) => release.tag_name === tag);
  const target = existing ? `repos/${repository}/releases/${existing.id}` : `repos/${repository}/releases`;
  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  execFileSync('gh', ['api', target, '-X', existing ? 'PATCH' : 'POST', '--input', '-'], {
    input: JSON.stringify({ tag_name: tag, name: version, body: notes, target_commitish: commit }),
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  console.log(`${existing ? 'Updated' : 'Created'} GitHub release ${tag}`);
} catch (error) {
  console.error('Error creating release:', error.message);
  if (process.env.DEBUG) console.error(error.stack);
  process.exitCode = 1;
}
