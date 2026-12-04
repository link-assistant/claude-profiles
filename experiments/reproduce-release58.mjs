/** Offline comparison against main; no npm commands, writes, or network access. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { publishToNpm } from '../scripts/publish-to-npm.mjs';

const pkg = { name: '@link-assistant/claude-profiles', version: '1.3.0' };
const commands = [];
const outputs = [];
const original = execFileSync('git', ['show', '5c386e24558a665e10606188085b8baff557480d:scripts/publish-to-npm.mjs'], { encoding: 'utf8' })
  .replace(/^#!.*\n/, '')
  .replace("import { readFileSync, appendFileSync } from 'fs';", '')
  .replace(/main\(\);\s*$/, 'await main();');

// Model an unrelated package having the requested version while this package
// has no such release. Preserve the old helper's command-stream result shape.
const mockUse = async (name) => {
  if (name === 'lino-arguments') return { makeConfig: () => ({ shouldPull: false }) };
  if (name !== 'command-stream') throw new Error(`Unexpected dependency: ${name}`);
  return { $: (strings, ...values) => {
    const command = strings.reduce((text, part, index) => text + part + (values[index] ?? ''), '');
    commands.push(command);
    const result = { code: command.includes('test-anywhere@') ? 0 : 1, stdout: '1.3.0', stderr: '' };
    return { run: async () => result, then: (resolve) => resolve(result) };
  } };
};
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
await new AsyncFunction('readFileSync', 'appendFileSync', 'fetch', 'process', 'mockUse', original)(
  () => JSON.stringify(pkg),
  (_file, value) => outputs.push(value),
  async () => ({ text: async () => '({ use: mockUse })' }),
  { argv: ['node', 'publish-to-npm.mjs'], env: { GITHUB_OUTPUT: 'mock' }, exit: (code) => { throw new Error(`Unexpected exit ${code}`); } },
  mockUse,
);
assert.ok(commands[0].includes('test-anywhere@1.3.0'));
assert.ok(outputs.includes('published=true\n'));
assert.equal(commands.length, 1, 'old helper incorrectly skipped publication');
console.log('BEFORE: unrelated package version produces a false published=true result.');

const fixedCommands = [];
let visible = false;
await publishToNpm({ packageJson: pkg, wait: async () => {}, run: (_command, args) => {
  fixedCommands.push(args);
  if (args[0] === 'publish') {
    visible = true;
    return { status: 0, stdout: '', stderr: '' };
  }
  assert.equal(args[1], `${pkg.name}@${pkg.version}`);
  return visible
    ? { status: 0, stdout: '"1.3.0"', stderr: '' }
    : { status: 1, stdout: '{"error":{"code":"E404"}}', stderr: '' };
} });
assert.deepEqual(fixedCommands.map((args) => args[0]), ['view', 'publish', 'view']);
console.log('AFTER: the actual package is published and verified before success.');
