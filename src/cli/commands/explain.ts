import path from 'node:path';
import pc from '../../core/colors.js';
import { CHECKS, type CheckCode } from '../../core/checker/catalogue.js';
import { fixFor } from '../../core/checker/fixes.js';
import { DEFAULT_CONFIG } from '../../core/config/index.js';
import { packageRoot } from '../../core/package-root.js';
import { closest } from '../../core/suggest.js';
import { isPluginName } from '../../core/plugin-name.js';
import { shippedNames } from '../../core/shipped-names.js';
import { PluginRun } from '../../plugins/roles/roles.js';
import { UsageError } from '../errors.js';
import { loadProject } from '../project.js';
import { printJson } from '../read.js';

/** What the catalogue says about one code, as `explain` prints it and `--json` carries it. */
function entry(code: CheckCode) {
  const check = CHECKS[code];
  const fix = fixFor(code);
  return { code, severity: check.severity, summary: check.summary, ...(fix !== undefined && { fix }), appliesTo: [...check.appliesTo], rfc: check.rfc, manual: check.manual };
}

type Entry = ReturnType<typeof entry>;

/** The RFCs are not in the npm package, so an installed user reads them here. */
const RFC_FOLDER_URL = 'https://github.com/iksnerd/blazon/tree/main/docs/rfc';

/** `1#4` is section 4 of RFC 0001. */
function rfcText(rfc: string): string {
  const [number = '', section] = rfc.split('#');
  return `RFC ${number.padStart(4, '0')}${section ? `, section ${section}` : ''} (${RFC_FOLDER_URL})`;
}

/** Up to three codes near what was typed, nearest first: the helper that suggests a command, asked again without the one it named. */
function nearest(typed: string): string[] {
  const left = Object.keys(CHECKS);
  const found: string[] = [];
  for (let i = 0; i < 3; i++) {
    const code = closest(typed, left);
    if (code === undefined) break;
    found.push(code);
    left.splice(left.indexOf(code), 1);
  }
  return found;
}

function printOne(item: Entry): void {
  const color = item.severity === 'error' ? pc.red : item.severity === 'warning' ? pc.yellow : pc.dim;
  console.log(`\n  ${pc.bold(item.code)}  ${color(item.severity)}\n`);
  console.log(`  ${item.summary}`);
  if (item.fix !== undefined) console.log(`\n  ${pc.bold('Fix')}  ${item.fix}`);
  console.log(`\n  ${pc.bold('Read')}  docs/manual/${item.manual}.md, ${rfcText(item.rfc)}\n`);
}

/** The plugin a code of the form `<plugin>/<code>` names, or undefined. Plugins report their own codes, so the catalogue has none of them. */
function pluginOf(code: string): string | undefined {
  const plugin = code.split('/')[0] ?? '';
  return code.includes('/') && isPluginName(plugin) ? plugin : undefined;
}

function unknownCode(code: string): UsageError {
  const near = nearest(code);
  return new UsageError(
    `unknown code "${code}"`,
    near.length > 0 ? `Did you mean ${near.map((name) => `"${name}"`).join(', ')}? Run blazon explain to list every code.` : 'Run blazon explain to list every code.',
    'unknown-finding-code',
  );
}

/**
 * A plugin's code, from what its manifest says (RFC 0005 section 3.8). The plugin is one the config of the working folder lists
 * or one that ships with blazon; for any other name the code is unknown. A plugin that says nothing, or cannot be asked, still
 * exits 0: the finding is real, and there is nothing more to tell.
 */
async function explainPlugin(code: string, plugin: string, options: { json?: boolean }): Promise<number> {
  const cwd = process.cwd();
  let config;
  try {
    config = await loadProject(cwd);
  } catch {
    config = undefined; // not in a project: only a shipped plugin can be asked
  }
  const shipped = shippedNames().includes(plugin);
  if (!shipped && !config?.plugins?.some((entry) => entry.name === plugin)) throw unknownCode(code);
  const described = await new PluginRun(config ?? DEFAULT_CONFIG, cwd).describe(plugin);
  const problem = described && 'problem' in described ? described.problem : undefined;
  const found = described && 'codes' in described ? described.codes.find((item) => `${plugin}/${item.code}` === code) : undefined;
  const manual = shipped ? `docs/manual/14-shipped-plugins.md#${plugin.replaceAll('.', '')}` : undefined;
  if (options.json) {
    printJson('explain', true, {
      code,
      plugin,
      ...(found && { summary: found.summary, ...(found.fix !== undefined && { fix: found.fix }) }),
      ...(manual !== undefined && { manual }),
    });
    return 0;
  }
  const without = found ? '' : shipped ? ', which reports its own codes' : problem ? ', and blazon could not read its manifest' : ', which does not describe this code';
  console.log(`\n  ${pc.bold(code)}  a finding of the plugin ${plugin}${without}`);
  if (found) console.log(`\n  ${found.summary}`);
  if (found?.fix !== undefined) console.log(`\n  ${pc.bold('Fix')}  ${found.fix}`);
  if (problem) console.log(`\n  ${problem}`);
  if (manual !== undefined) console.log(`\n  ${pc.bold('Read')}  ${path.join(packageRoot(), manual)}`);
  console.log();
  return 0;
}

/** `blazon explain [code]`: one code in full, or every code with its severity and summary. Exit 2 for a code that does not exist. */
export function runExplain(code: string | undefined, options: { json?: boolean } = {}): number | Promise<number> {
  if (code === undefined) {
    const items = Object.keys(CHECKS)
      .sort()
      .map((name) => entry(name as CheckCode));
    if (options.json) printJson('explain', true, { codes: items });
    else {
      const width = Math.max(...items.map((item) => item.code.length));
      console.log();
      for (const item of items) console.log(`  ${item.code.padEnd(width)}  ${item.severity.padEnd(7)}  ${item.summary}`);
      console.log('\n  Run blazon explain <code> for the fix and where to read more.\n');
    }
    return 0;
  }
  const plugin = pluginOf(code);
  if (plugin !== undefined) return explainPlugin(code, plugin, options);
  if (!Object.hasOwn(CHECKS, code)) throw unknownCode(code);
  const item = entry(code as CheckCode);
  if (options.json) printJson('explain', true, item);
  else printOne(item);
  return 0;
}
