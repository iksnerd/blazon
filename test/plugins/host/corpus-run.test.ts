import { describe, it, expect, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PluginRun } from '../../../src/plugins/roles/roles.js';
import { RunBreakers } from '../../../src/plugins/roles/gate.js';
import type { Call, Result } from '../../../src/plugins/host/call.js';
import { roleRuntime } from '../../../src/plugins/wire/profile.js';
import { BRAND, answer, cleanup, dirs, install, script } from '../support/fixtures.js';
import { caseFiles, loadCase, name, notApplicable } from '../support/spec.js';

// The call cases (RFC 0002 sections 4 to 6) read what `run` was given by PluginRun and what it returned, through a wrapper that calls the real
// `run`: nothing is replaced, so blazon's own code still decides the env, the timeout, the limits and the answer table, and a real process runs.
const seen = vi.hoisted(() => [] as { call: Call; result: Result }[]);
vi.mock('../../../src/plugins/host/call.js', async (importActual) => {
  const actual = await importActual<typeof import('../../../src/plugins/host/call.js')>();
  return {
    ...actual,
    run: async (call: Call) => {
      const result = await actual.run(call);
      seen.push({ call, result });
      return result;
    },
  };
});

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

describe('a call (4 to 6), through PluginRun', () => {
  for (const file of caseFiles('call')) {
    it(
      `agrees with ${name(file)}`,
      async () => {
        const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
        // Everything the case gives is what an operator and a plugin would: the program is the plugin's request call, the case's env is a variable
        // its manifest lists and the config approves, its timeout is the manifest's timeout_ms, and the host's own variables are set in this process.
        // PluginRun sends its own request as stdin, so a case's `stdin` is not given: a case that reads it is checked against that request.
        const allowed = ['about', 'rfc', 'program', 'timeout_s', 'stdin', 'env', 'host_env', 'expect'];
        const given: Record<string, string> = { ...(raw.env ?? {}) };
        const manifest = { v: 2, roles: ['build'], env: Object.keys(given), timeout_ms: Math.round(raw.timeout_s * 1000) };
        const text = raw.program as string;
        expect(text.startsWith('#!/bin/sh\n'), 'a corpus program is a /bin/sh script').toBe(true);
        const plugin = `#!/bin/sh\ncase "$1" in\n  --blazon-manifest) printf '%s' '${JSON.stringify(manifest)}'; exit 0;;\nesac\n${text.slice('#!/bin/sh\n'.length)}`;
        const installed = install({ [PLUGIN]: { script: plugin, approve: Object.keys(given) } });

        const saved = { ...process.env };
        Object.assign(process.env, raw.host_env ?? {}, given);
        seen.length = 0;
        try {
          const findings = await new PluginRun(installed.config, installed.cwd, { log: () => {} }).build(BRAND);
          const failed = findings.filter((f) => f.code === 'plugin-failed');
          // The manifest call is the first the plugin is given; the request call, which the case describes, is the last
          const { call, result } = seen[seen.length - 1]!;
          expect(call.stdin, `${raw.about}: the request call was not the last`).toBeDefined();
          expect(call.timeout, 'PluginRun gives the call the manifest timeout').toBe(raw.timeout_s);

          // blazon's roles define exit 1 as no answer (the profile's exit_codes for both roles are 0 and 2): the call must still end as a break
          // through PluginRun, and the report lists the file as not applicable, read without recording.
          const roles = ['build', 'check'].map((role) => roleRuntime(role).answers);
          if (raw.expect.outcome === 'exit' && !roles.some((answers) => answers.includes(raw.expect.exit))) {
            expect(result.answered, `${raw.about}: blazon's roles take exit ${raw.expect.exit} as a break`).toBe(false);
            expect(failed, `${raw.about}: PluginRun must report the break`).toHaveLength(1);
            expect(failed[0]!.message).toContain(result.breakReason);
            return notApplicable(file, `blazon's check and build roles define exit ${raw.expect.exit} as no answer (the profile's exit_codes are 0 and 2), so no blazon call passes it on (RFC 0002 sections 2 and 6)`);
          }
          const found = loadCase(file, allowed);
          const { expect: want } = found;
          expect(Object.keys(want).filter((key) => !['outcome', 'exit', 'stdout', 'stdout_bytes', 'stderr_bytes_at_most'].includes(key))).toEqual([]);

          if (want.outcome === 'exit') {
            expect(result.answered && result.code, `${found.about}: ${JSON.stringify(result)}`).toBe(want.exit);
            // What the case says of stdin is that it arrives byte for byte, so a plugin that echoes it prints the request PluginRun sent in
            // place of the case's literal (which PluginRun cannot deliver)
            if ('stdin' in found) expect(result.stdout.toString()).toBe(call.stdin!.toString());
            else if ('stdout' in want) expect(result.stdout.toString()).toBe(want.stdout);
            if ('stdout_bytes' in want) expect(result.stdout.length).toBe(want.stdout_bytes);
            if ('stderr_bytes_at_most' in want) expect(result.stderr.length).toBeLessThanOrEqual(want.stderr_bytes_at_most);
            // PluginRun's own reading of the answer: exit 2 is "could not answer" with the plugin's reason; exit 0 is no call failure
            // (a plugin that answers with text that is not a build answer is refused after the call, which is not the call's end)
            if (want.exit === 2) expect(failed.map((f) => f.message).join('\n')).toContain(`could not answer: ${String(want.stdout).trim()}`);
            else expect(failed.filter((f) => !f.message.startsWith('its answer')), found.about).toEqual([]);
          } else {
            expect(want.outcome).toBe('break');
            expect(result.answered, found.about).toBe(false);
            expect(result.breakReason).not.toBe('');
            expect(failed, `${found.about}: PluginRun must report the break`).toHaveLength(1);
            expect(failed[0]!.message).toContain(result.breakReason);
          }
        } finally {
          for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
          Object.assign(process.env, saved);
        }
      },
      30_000
    );
  }
});
