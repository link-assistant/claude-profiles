#!/usr/bin/env node

/** Publish the version in package.json, including retries after a version commit. */
import { appendFileSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const registry = 'https://registry.npmjs.org/';
const runCommand = (command, args) => spawnSync(command, args, { encoding: 'utf8' });
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function commandError(command, result) {
  return new Error(`${command} failed: ${result.error?.message || result.stderr || result.stdout || `exit ${result.status}`}`);
}

/** Exported for offline regression tests; commands run without a shell. */
export async function publishToNpm({
  packageJson = JSON.parse(readFileSync('package.json', 'utf8')),
  shouldPull = false,
  run = runCommand,
  wait = delay,
  attempts = 3,
  debug = false,
} = {}) {
  if (debug) {
    console.log('Release diagnostics:', JSON.stringify({
      node: process.version,
      githubActions: process.env.GITHUB_ACTIONS === 'true',
      oidcRequestAvailable: Boolean(process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN),
      tokenProvided: Boolean(process.env.NODE_AUTH_TOKEN),
    }));
  }
  if (shouldPull) {
    const result = run('git', ['pull', '--ff-only', 'origin', 'main']);
    if (result.status !== 0) throw commandError('git pull', result);
    packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
  }

  const { name, version } = packageJson;
  const spec = `${name}@${version}`;

  function isPublished() {
    const result = run('npm', ['view', spec, 'version', '--json', `--registry=${registry}`]);
    if (result.status === 0) {
      const response = JSON.parse(result.stdout);
      // npm 11 returns a scalar; npm 12 returns an array even for an exact version.
      const actualVersion = Array.isArray(response) && response.length === 1 ? response[0] : response;
      if (actualVersion !== version) {
        throw new Error(`Registry returned an unexpected version for ${spec}: ${result.stdout}`);
      }
      return true;
    }
    // Authentication, network, and registry failures are not missing versions.
    let code;
    try { code = JSON.parse(result.stdout).error?.code; } catch { /* npm may only write stderr */ }
    if (code === 'E404' || /\bE404\b/.test(result.stderr || '')) return false;
    throw commandError(`npm view ${spec}`, result);
  }

  console.log(`Checking ${spec} on ${registry}`);
  if (isPublished()) {
    console.log(`${spec} is already published`);
    return { published: true, published_version: version, already_published: true };
  }

  let published = false;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    console.log(`Publishing ${spec} (attempt ${attempt}/${attempts})...`);
    const args = ['publish', '--access', 'public', '--provenance', `--registry=${registry}`];
    if (debug) args.push('--loglevel=verbose');
    const result = run('npm', args);
    if (result.stdout) console.log(result.stdout.trim());
    if (debug && result.status === 0 && result.stderr) console.error(result.stderr.trim());
    if (result.status === 0) {
      published = true;
      break;
    }
    console.error(commandError('npm publish', result).message);
    if (attempt < attempts) await wait(10000);
  }
  if (!published) {
    throw new Error(`Failed to publish ${spec}. Configure the npm trusted publisher for link-assistant/claude-profiles, workflow release.yml, with permission to publish. See README.md, "Recovering an unpublished version". A bootstrap token is optional and must be removed after OIDC is verified.`);
  }

  // A successful process exit alone is insufficient evidence of publication.
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (isPublished()) {
      console.log(`Verified ${spec} on npm`);
      return { published: true, published_version: version, already_published: false };
    }
    if (attempt < attempts) await wait(10000);
  }
  throw new Error(`npm publish exited successfully, but ${spec} is still missing from the registry`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const outputs = await publishToNpm({
      shouldPull: process.argv.includes('--should-pull') || process.env.SHOULD_PULL === 'true',
      debug: Boolean(process.env.DEBUG),
    });
    if (process.env.GITHUB_OUTPUT) {
      for (const [key, value] of Object.entries(outputs)) {
        appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
      }
    }
  } catch (error) {
    console.error(error.message);
    if (process.env.DEBUG) console.error(error.stack);
    process.exitCode = 1;
  }
}
