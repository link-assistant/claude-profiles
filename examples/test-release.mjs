import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { load } from 'js-yaml';
import { publishToNpm } from '../scripts/publish-to-npm.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = { name: '@link-assistant/claude-profiles', version: '1.3.0' };
const ok = { status: 0, stdout: '', stderr: '' };
const found = { ...ok, stdout: '"1.3.0"' };
const missing = { status: 1, stdout: '{"error":{"code":"E404"}}', stderr: 'npm error E404' };

function publisher(results) {
  const calls = [];
  let waits = 0;
  return {
    calls,
    waits: () => waits,
    publish: () => publishToNpm({ packageJson, wait: async () => { waits++; }, run: (command, args) => {
      calls.push([command, ...args]);
      assert.ok(results.length, 'unexpected extra command');
      return results.shift();
    } }),
  };
}

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'claude-release-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'package.json'), JSON.stringify(packageJson));
  mkdirSync(join(dir, '.changeset'));
  return dir;
}

function runScript(script, cwd, args = [], env = {}) {
  return spawnSync(process.execPath, [join(root, 'scripts', script), ...args], {
    cwd, encoding: 'utf8', timeout: 15000,
    env: { ...process.env, ...env },
  });
}

function mockCommand(dir, name, source) {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, name), `#!${process.execPath}\n${source}`, { mode: 0o755 });
  return `${bin}:${process.env.PATH}`;
}

test('publishes the actual package and verifies the registry before success', { timeout: 10000 }, async () => {
  const p = publisher([missing, ok, found]);
  assert.deepEqual(await p.publish(), { published: true, published_version: '1.3.0', already_published: false });
  assert.equal(p.calls[0][2], '@link-assistant/claude-profiles@1.3.0');
  assert.equal(p.calls[1][1], 'publish');
  assert.ok(p.calls[1].includes('--provenance'));
  assert.ok(!p.calls[1].includes('--loglevel=verbose'));
  assert.equal(p.calls[2][1], 'view');
});

test('already published versions skip npm publish on retries', async () => {
  const p = publisher([found]);
  assert.equal((await p.publish()).already_published, true);
  assert.equal(p.calls.length, 1);
});

test('npm authentication tracing includes successful fallback diagnostics when enabled', async (t) => {
  const diagnostics = [];
  const originalError = console.error;
  console.error = (message) => diagnostics.push(message);
  t.after(() => { console.error = originalError; });
  const results = [missing, { ...ok, stderr: 'OIDC unavailable; bootstrap credential used' }, found];
  const calls = [];
  await publishToNpm({ packageJson, debug: true, run: (command, args) => {
    calls.push([command, ...args]);
    return results.shift();
  } });
  assert.ok(calls.find((call) => call[1] === 'publish').includes('--loglevel=verbose'));
  assert.deepEqual(diagnostics, ['OIDC unavailable; bootstrap credential used']);
});

test('accepts the single-version array returned by npm 12', async () => {
  const p = publisher([{ ...ok, stdout: '["1.3.0"]' }]);
  assert.equal((await p.publish()).already_published, true);
  assert.equal(p.calls.length, 1);
});

test('an unexpected registry version cannot report success', async () => {
  const p = publisher([{ ...ok, stdout: '["1.2.3"]' }]);
  await assert.rejects(p.publish(), /unexpected version/);
  assert.equal(p.calls.length, 1);
});

test('failed publish commands never report success', async () => {
  const denied = { status: 1, stdout: '', stderr: 'npm error ENEEDAUTH' };
  const p = publisher([missing, denied, denied, denied]);
  await assert.rejects(p.publish(), /Failed to publish.*trusted publisher/);
  assert.equal(p.calls.filter((call) => call[1] === 'publish').length, 3);
  assert.equal(p.waits(), 2);
});

test('a zero exit code cannot hide an unpublished version', async () => {
  const p = publisher([missing, ok, missing, missing, missing]);
  await assert.rejects(p.publish(), /still missing from the registry/);
});

test('registry propagation is retried without publishing twice', async () => {
  const p = publisher([missing, ok, missing, found]);
  assert.equal((await p.publish()).published, true);
  assert.equal(p.calls.filter((call) => call[1] === 'publish').length, 1);
  assert.equal(p.waits(), 1);
});

for (const code of ['E401', 'E403', 'ENOTFOUND', 'E500']) {
  test(`registry ${code} fails without attempting publication`, async () => {
    const p = publisher([{ status: 1, stdout: JSON.stringify({ error: { code } }), stderr: code }]);
    await assert.rejects(p.publish(), new RegExp(code));
    assert.equal(p.calls.length, 1);
  });
}

test('the CLI exits nonzero and leaves success outputs empty on registry failure', (t) => {
  const dir = fixture(t);
  const output = join(dir, 'output');
  writeFileSync(output, '');
  const path = mockCommand(dir, 'npm', "console.error('npm error E401'); process.exit(1);\n");
  const result = runScript('publish-to-npm.mjs', dir, [], { PATH: path, GITHUB_OUTPUT: output });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /E401/);
  assert.equal(readFileSync(output, 'utf8'), '');
});

test('the CLI reports a verified existing version without changesets', (t) => {
  const dir = fixture(t);
  const output = join(dir, 'output');
  writeFileSync(output, '');
  const path = mockCommand(dir, 'npm', "if (process.argv[2] !== 'view') process.exit(1); console.log(JSON.stringify('1.3.0'));\n");
  const result = runScript('publish-to-npm.mjs', dir, [], { PATH: path, GITHUB_OUTPUT: output });
  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(output, 'utf8'), /published=true\npublished_version=1.3.0\nalready_published=true/);
  assert.equal(readdirSync(join(dir, '.changeset')).length, 0);
});

test('manual changesets target this package and keep descriptions literal', (t) => {
  const dir = fixture(t);
  const description = 'Fix "release" with $(touch unexpected) and `commands`';
  const result = runScript('create-manual-changeset.mjs', dir, [], { BUMP_TYPE: 'patch', DESCRIPTION: description });
  assert.equal(result.status, 0, result.stderr);
  const files = readdirSync(join(dir, '.changeset'));
  assert.equal(files.length, 1);
  const content = readFileSync(join(dir, '.changeset', files[0]), 'utf8');
  assert.deepEqual(load(content.split('---')[1]), { [packageJson.name]: 'patch' });
  assert.ok(content.includes(description));
});

for (const existing of [false, true]) {
  test(`GitHub release ${existing ? 'updates an existing tag' : 'creates a tag at the version commit'}`, (t) => {
    const dir = fixture(t);
    writeFileSync(join(dir, 'CHANGELOG.md'), '# Changelog\n\n## 1.3.0\n\n### Minor Changes\n\n- Release fix\n\n## 1.2.3\n\n- Old change\n');
    const path = mockCommand(dir, 'gh', `
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args.includes('--paginate')) {
  console.log(JSON.stringify([[${existing ? '{tag_name:"v1.3.0",id:42}' : ''}], []]));
} else {
  fs.writeFileSync('release-request.json', JSON.stringify({ args, body: JSON.parse(fs.readFileSync(0, 'utf8')) }));
}
`);
    mockCommand(dir, 'git', "console.log('version-commit-sha');\n");
    const result = runScript('create-github-release.mjs', dir, ['--release-version', '1.3.0', '--repository', 'link-assistant/claude-profiles'], { PATH: path });
    assert.equal(result.status, 0, result.stderr);
    const request = JSON.parse(readFileSync(join(dir, 'release-request.json'), 'utf8'));
    assert.equal(request.args[1], `repos/link-assistant/claude-profiles/releases${existing ? '/42' : ''}`);
    assert.equal(request.args[3], existing ? 'PATCH' : 'POST');
    assert.equal(request.body.body, '### Minor Changes\n\n- Release fix');
    assert.equal(request.body.target_commitish, 'version-commit-sha');
  });
}

test('real Changesets versioning keeps the npm lockfile synchronized', { timeout: 20000 }, (t) => {
  const dir = fixture(t);
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ version: '1.3.0', packages: { '': packageJson } }));
  writeFileSync(join(dir, '.changeset', 'config.json'), readFileSync(join(root, '.changeset', 'config.json')));
  writeFileSync(join(dir, '.changeset', 'fix.md'), `---\n"${packageJson.name}": patch\n---\n\nRecover publishing\n`);
  symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'), 'dir');
  const result = runScript('changeset-version.mjs', dir);
  assert.equal(result.status, 0, result.stderr);
  const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(dir, 'package-lock.json'), 'utf8'));
  assert.equal(pkg.version, '1.3.1');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.ok(!readdirSync(join(dir, '.changeset')).includes('fix.md'));
});

const workflowFile = process.env.RELEASE_WORKFLOW_FILE || join(root, '.github/workflows/release.yml');
const workflow = load(readFileSync(workflowFile, 'utf8'));

test('workflow recovers a committed version after changesets have been consumed', () => {
  const publish = workflow.jobs.release.steps.find((step) => step.id === 'publish');
  assert.equal(publish.if, undefined, 'publishing must not depend on version/changeset step outputs');
  assert.ok(!publish.run.includes('--should-pull'), 'publish the checked-out version that was tested');
});

test('workflow offers recovery without a bump, checks manual releases and defaults to OIDC', () => {
  const inputs = workflow.on.workflow_dispatch.inputs;
  assert.ok(inputs.release_mode.options.includes('publish-existing'));
  assert.equal(inputs.use_npm_token.default, false);
  assert.equal(inputs.debug.default, false);
  assert.equal(inputs.configure_trusted_publisher.default, false);
  for (const id of ['release', 'instant-release']) {
    const job = workflow.jobs[id];
    assert.match(job.if, /github.ref == 'refs\/heads\/main'/);
    assert.match(job.if, /needs.check.result == 'success'/);
    assert.ok(job.needs.includes('check'));
    assert.equal(job.permissions['id-token'], 'write');
    assert.equal(job.steps.find((step) => step.uses === 'actions/setup-node@v4').with['node-version'], '24.x');
  }
  const manual = workflow.jobs['instant-release'];
  assert.ok(manual.if.includes("(inputs.release_mode == 'publish-existing' || (github.ref == 'refs/heads/main' && inputs.release_mode == 'instant'))"));
  assert.equal(manual.steps.find((step) => step.uses === 'actions/checkout@v4').with.ref, '${{ github.ref }}');
  assert.equal(workflow.jobs.release.steps.find((step) => step.uses === 'actions/checkout@v4').with.ref, 'main');
  assert.equal(manual.steps.find((step) => step.id === 'version').if, "inputs.release_mode == 'instant'");
  assert.equal(manual.steps.find((step) => step.id === 'publish').if, undefined);
  const trust = manual.steps.find((step) => step.name === 'Register npm trusted publisher');
  assert.equal(trust.if, 'inputs.configure_trusted_publisher');
  assert.equal(trust.env.NODE_AUTH_TOKEN, '${{ secrets.NPM_TOKEN }}');
  assert.match(trust.run, /npm trust github.*--file release.yml.*--allow-publish/);
  assert.ok(manual.steps.indexOf(trust) < manual.steps.findIndex((step) => step.id === 'publish'));
  assert.equal(manual.steps.find((step) => step.id === 'publish').env.NODE_AUTH_TOKEN, "${{ inputs.use_npm_token && secrets.NPM_TOKEN || '' }}");
  assert.ok(!JSON.stringify(workflow.jobs.release).includes('NPM_TOKEN'));
  for (const job of [workflow.jobs.release, manual]) {
    assert.ok(!job.steps.some((step) => step.run?.includes('format-github-release.mjs')));
  }
});
