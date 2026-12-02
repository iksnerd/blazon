import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CONFIG } from '../../../src/core/config/index.js';
import { recordPin } from '../../../src/plugins/pins/lock.js';
import type { BlazonConfig } from '../../../src/types/index.js';
import { tempDir } from '../../support/project';

// Fixture plugins and the projects they are installed in, shared by the tests of the roles and of the profile.

export const dirs: string[] = [];
export function cleanup(): void {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
}

export const BRAND = { format: 'blazon-brand', version: 2, tokens: [] };

/** A fixture plugin: the manifest call answers with `manifest`, and a request runs `body` after its stdin is read. */
export function script(manifest: object, body: string): string {
  return `#!/bin/sh
case "$1" in
  --blazon-manifest) printf '%s' '${JSON.stringify(manifest)}'; exit 0;;
esac
cat > "\${REQUEST_COPY:-/dev/null}"
${body}
`;
}
export const answer = (findings: unknown[]) => `cat <<'EOF'\n${JSON.stringify({ findings })}\nEOF`;

/** The variables a fixture plugin is approved for unless the test says otherwise. */
export const TEST_VARIABLES = ['REQUEST_COPY', 'BLAZON_SECRET_TOKEN'];

/**
 * TEST_VARIABLES, less the secret when the fixture's manifest does not list it: approving a BLAZON_SECRET_ variable labels it for that plugin,
 * and a plugin whose secret_env does not take a secret labelled for it is refused (RFC 0002 section 3.5).
 */
export const approvedFor = (script: string): string[] => TEST_VARIABLES.filter((variable) => !variable.startsWith('BLAZON_SECRET_') || script.includes(`"${variable}"`));

export interface Installed {
  cwd: string;
  config: BlazonConfig;
}

/**
 * A project with plugins installed. Each entry approves `approve` in its `env`; by default only `TEST_VARIABLES`, the ones the tests use to read
 * back the request and to plant a secret, so a test that wants the refusal of an unapproved variable passes its own list.
 * Pinned plugins are put in plugins/<name>/ and recorded in the lock, unpinned ones where blazon looks for them. */
export function install(plugins: Record<string, { script: string; pinned?: boolean; options?: object; approve?: string[] }>, extra: Partial<BlazonConfig> = {}): Installed {
  const cwd = tempDir();
  for (const [name, plugin] of Object.entries(plugins)) {
    const where = plugin.pinned === false ? path.join(cwd, '.blazon', 'plugins') : path.join(cwd, 'plugins', name);
    fs.mkdirSync(where, { recursive: true, mode: 0o700 });
    const file = path.join(where, `blazon-${name}`);
    fs.writeFileSync(file, plugin.script);
    fs.chmodSync(file, 0o755);
    if (plugin.pinned !== false) recordPin(cwd, name, where);
  }
  const config = { ...DEFAULT_CONFIG, plugins: Object.entries(plugins).map(([name, plugin]) => ({ name, ...(plugin.options && { options: plugin.options }), env: plugin.approve ?? approvedFor(plugin.script) })), ...extra } as BlazonConfig;
  return { cwd, config };
}

