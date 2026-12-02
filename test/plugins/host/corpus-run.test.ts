import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PluginRun } from '../../../src/plugins/roles/roles.js';
import { RunBreakers } from '../../../src/plugins/roles/gate.js';
import { BRAND, answer, cleanup, dirs, install, script } from '../support/fixtures.js';
import { caseFiles, loadCase, name, notApplicable } from '../support/spec.js';

// The breaker (RFC 0002 section 7) and admission (3.5, 3.6) cases of corpus/core, run through PluginRun: the call path `blazon check`,
// `blazon build` and `blazon tokens` use. A real program answers each call, so blazon's own code reads its exit code, decides whether to start
// it, and records the call on the breaker. The case gives only what an operator and a plugin would: a manifest, a config, a lock.

afterEach(cleanup);

const PLUGIN = 'corpus.case';
const PATH = process.env.PATH ?? '/usr/bin:/bin';

function marker(tag: string): string {
  const file = path.join(os.tmpdir(), `blazon-corpus-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}-${tag}`);
  dirs.push(file);
  return file;
}

describe('the breaker (7), through PluginRun', () => {
  for (const file of caseFiles('breaker')) {
    it(`agrees with ${name(file)}`, async () => {
      const found = loadCase(file, ['about', 'rfc', 'sequence', 'opens_after_index']);
      // The plugin does what the next file says: exit 1 (a break for both roles), exit 2 with a reason, or an answer with no findings
      const next = marker('next');
      const body = `case "$(cat "$CASE_NEXT")" in\n  break) exit 1;;\n  exit-2) echo 'cannot judge this brand'; exit 2;;\n  *) printf '%s' '{"findings":[]}';;\nesac`;
      const installed = install({ [PLUGIN]: { script: script({ v: 2, roles: ['check'], env: ['CASE_NEXT'] }, body), approve: ['CASE_NEXT'] } });
      const gate = new RunBreakers();
      const run = new PluginRun(installed.config, installed.cwd, { env: { PATH, CASE_NEXT: next }, gate, log: () => {} });
      let opened: number | null = null;
      for (const [index, call] of (found.sequence as string[]).entries()) {
        expect(['break', 'answer', 'exit-2'], `unknown call ${call}`).toContain(call);
        fs.writeFileSync(next, call);
        await run.check(BRAND);
        const open = gate.stopped(PLUGIN) !== undefined;
        if (opened === null && open) opened = index;
        if (opened !== null) expect(open, `closed again at call ${index} (${found.about})`).toBe(true);
      }
      expect(opened, found.about).toBe(found.opens_after_index);
    });
  }
});

/** The cases blazon's profile cannot take (RFC 0002 section 14, step 5), with the reason the report gives. */
const ADMIT_NOT_APPLICABLE: { applies: (found: any) => boolean; reason: string }[] = [
  { applies: (found) => found.labels.delegated.length > 0, reason: 'blazon delivers no variable as a capability (RFC 0002 section 3.7): it has no relay, so no label is delegated' },
  { applies: (found) => found.flows.returns_secret === true, reason: "blazon's check and build roles return no secret (RFC 0002 section 3.6): their answer is findings" },
];

describe('admission (3.5 and 3.6), through PluginRun', () => {
  for (const folder of ['admit/start', 'admit/refuse'] as const) {
    for (const file of caseFiles(folder)) {
      it(`agrees with ${name(file)}`, async () => {
        const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
        const skip = ADMIT_NOT_APPLICABLE.find((rule) => rule.applies(raw));
        if (skip) return notApplicable(file, skip.reason);
        const found = loadCase(file, ['about', 'rfc', 'manifest', 'labels', 'marked_fields', 'pinned', 'mode', 'flows', 'expect']);
        expect(found.expect.admit, `${name(file)} is in ${folder}`).toBe(folder === 'admit/start');

        // A check plugin authorizes and a build plugin does not (blazon's profile), so the case's flow picks the role. A variable the case
        // labels is one blazon labels by its prefix, and the operator grants it to this plugin in the config entry's env.
        const role = found.flows.authorizes ? 'check' : 'build';
        const labelled = new Set<string>(found.labels.env);
        const rename = (variable: string) => (labelled.has(variable) ? `BLAZON_SECRET_${variable}` : variable);
        const manifest = JSON.parse(JSON.stringify(found.manifest).replaceAll('$role', role));
        for (const key of ['env', 'secret_env']) if (manifest[key]) manifest[key] = manifest[key].map(rename);
        const approve = [...new Set<string>([...(manifest.env ?? []), ...[...labelled].map(rename)])];
        const env: Record<string, string> = { PATH, ...Object.fromEntries(approve.map((variable) => [variable, `value-of-${variable}`])) };

        const ran = marker('ran');
        const installed = install({ [PLUGIN]: { script: script(manifest, `touch ${ran}\n${answer([])}`), pinned: found.pinned, approve } });
        const named = found.mode === 'one-shot-named' ? [path.join(installed.cwd, '.blazon', 'plugins', `blazon-${PLUGIN}`)] : [];
        const log: string[] = [];
        const run = new PluginRun(installed.config, installed.cwd, { env, named, log: (line) => log.push(line) });
        const findings = role === 'check' ? await run.check(BRAND) : await run.build(BRAND);
        const failed = findings.filter((f) => f.code === 'plugin-failed');
        const warned = log.some((line) => line.includes('runs unpinned because it was named on the command line'));

        if (found.expect.admit) {
          expect(failed, `${found.about}: ${JSON.stringify(findings)}`).toEqual([]);
          expect(fs.existsSync(ran), `${found.about}: the plugin did not run`).toBe(true);
          expect(warned, found.about).toBe(found.expect.warn);
        } else {
          expect(fs.existsSync(ran), `${found.about}: the plugin ran`).toBe(false);
          expect(failed, `${found.about}: ${JSON.stringify(findings)}`).toHaveLength(1);
          const said = { 'label-not-accepted': 'which is labelled secret, but its manifest does not list it in secret_env', 'unpinned-must-pin': 'is not pinned, and a' }[found.expect.reason as string];
          expect(said, `no message known for ${found.expect.reason}`).toBeDefined();
          expect(failed[0]!.message, found.about).toContain(said);
        }
      });
    }
  }
});
