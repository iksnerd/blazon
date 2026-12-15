import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import { spawnSync } from '../../support/spawn';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../support/spec.js';
import { tempDir } from '../../support/project';
import { starterProject } from '../../support/init-project';
import { blazon, output } from '../../support/plugin-reference';

// The third reference plugin, examples/plugins/acme.go-notes: a Go program built on the grovyx plugin SDK. It was written for the
// grovyx plugin protocol (RFC 0002 of grovyx-spec), so running it inside blazon is the proof that a program written for one host
// also runs in the other. The binary is build output: the test builds it into a temporary folder and never into the source tree.

const SOURCE = path.join(ROOT_DIR, 'examples/plugins/acme.go-notes');
const NAME = 'acme.go-notes';
const hasGo = spawnSync('go', ['version']).status === 0;
if (!hasGo) console.warn('go-notes.test: skipped, go is not installed');

let built = '';
// The SDK is in a repository that is private for now, so a machine without access to it (CI, a clone by an outsider) cannot download it.
// That is a missing prerequisite, like a missing `go`, and not a defect: the tests skip and say why. Any other build failure still fails.
let sdkUnreachable = false;
const UNREACHABLE = /terminal prompts disabled|could not read Username|repository not found/i;

beforeAll(() => {
  if (!hasGo) return;
  built = path.join(tempDir('blazon-go-notes-'), `blazon-${NAME}`);
  const build = spawnSync('go', ['build', '-o', built, '.'], { cwd: SOURCE, encoding: 'utf-8' });
  const log = build.stdout + build.stderr;
  if (build.status !== 0 && UNREACHABLE.test(log)) {
    sdkUnreachable = true;
    console.warn('go-notes.test: skipped, the grovyx SDK module cannot be downloaded here (its repository is private)');
    return;
  }
  expect(build.status, log).toBe(0);
}, 300_000);

/** The starter with the built program copied in, pinned by the real command, and allowed in blazon.json. */
async function projectWithPlugin(): Promise<string> {
  const root = await starterProject();
  const folder = path.join(root, 'plugins', NAME);
  fs.mkdirSync(folder, { recursive: true });
  fs.copyFileSync(built, path.join(folder, `blazon-${NAME}`));
  fs.chmodSync(path.join(folder, `blazon-${NAME}`), 0o755);
  const pin = blazon(root, 'plugin', 'pin', `plugins/${NAME}`, '--name', NAME);
  expect(pin.status, output(pin)).toBe(0);
  const config = path.join(root, 'blazon.json');
  const brand = JSON.parse(fs.readFileSync(config, 'utf-8')) as Record<string, unknown>;
  fs.writeFileSync(config, `${JSON.stringify({ ...brand, plugins: [{ name: NAME }] }, null, 2)}\n`);
  return root;
}

describe.skipIf(!hasGo)('the Go reference plugin', () => {
  beforeEach(({ skip }) => skip(sdkUnreachable));

  it('passes `blazon plugin check`', () => {
    const result = blazon(ROOT_DIR, 'plugin', 'check', built);
    expect(result.status, output(result)).toBe(0);
    expect(result.stdout).toContain('Passed');
  }, 60_000);

  it('says it cannot judge a brand that is not a version 2 blazon brand', () => {
    const run = (brand: object) => spawnSync(built, [], { input: JSON.stringify({ v: 1, type: 'check', options: {}, brand }), encoding: 'utf-8' });
    const wrongFormat = run({ format: 'nope', version: 2, tokens: [] });
    expect(wrongFormat.status).toBe(2);
    expect(wrongFormat.stdout.split('\n')[0]).toBe('the brand in the request is not a blazon brand: its format is "nope", not "blazon-brand"');
    const wrongVersion = run({ format: 'blazon-brand', version: 9, tokens: [] });
    expect(wrongVersion.status).toBe(2);
    expect(wrongVersion.stdout.split('\n')[0]).toBe('the brand in the request is version 9; this reader understands version 2');
    expect(run({ format: 'blazon-brand', version: 2, tokens: [] }).status).toBe(0);
  });

  it('reports a token without a description in a real `blazon check`, as a warning that `--strict` turns into a failure', async () => {
    const root = await projectWithPlugin();
    const plain = blazon(root, 'check');
    expect(plain.status, output(plain)).toBe(0);
    expect(output(plain)).toContain('text.primary has no description');
    expect(output(plain)).toContain(`[${NAME}/empty-description]`);
    expect(blazon(root, 'check', '--strict').status).toBe(1);
  }, 120_000);

  it('is not run once its bytes change, whatever the pin once said', async () => {
    const root = await projectWithPlugin();
    fs.appendFileSync(path.join(root, 'plugins', NAME, `blazon-${NAME}`), 'edited after pinning');
    const result = blazon(root, 'check');
    expect(result.status).toBe(1);
    expect(output(result)).toContain('pin mismatch');
  }, 120_000);
});
