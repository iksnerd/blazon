import pc from '../core/colors.js';
import { compileBlazonData } from '../core/index.js';
import { blazonPinState, pinMismatchLine } from '../core/blazon-pin.js';
import { brandErrors } from '../core/checker/index.js';
import { LookupError, THEME_MODIFIER, type ReadContext } from '../core/read/index.js';
import type { BlazonConfig, BlazonData } from '../types/index.js';
import { UsageError } from './errors.js';
import { loadProject } from './project.js';

/**
 * The brand in `dir`, from the same compile as `check`. A brand with errors is still read; standard error says so, since a value may be wrong.
 * A blazon.lock that names another blazon build is a second, separate line, a warning only: it says nothing about a value. Only blazon.lock is read.
 */
export async function readBrand(dir: string): Promise<{ config: BlazonConfig; data: BlazonData }> {
  const config = await loadProject(dir);
  const data = await compileBlazonData(config, dir);
  const errors = brandErrors(data.findings);
  if (errors.length > 0) console.error(pc.yellow(`blazon: this brand has ${errors.length} error(s), so a value below may be wrong; run blazon check.`));
  const { problems, mismatch } = blazonPinState(dir);
  for (const problem of problems) console.error(pc.yellow(`blazon: ${problem.message}`));
  if (mismatch) console.error(pc.yellow(pinMismatchLine(mismatch)));
  return { config, data };
}

/**
 * The context a read command was asked about, from `--theme <name>` (which is `--context theme=<name>`) and `--context <modifier>=<name>`; undefined when
 * neither was typed, and a list when `--context` was repeated, one per modifier. Both together, two values for one modifier and a value that is not `modifier=name`
 * are wrong uses of the command line. Whether the context
 * exists is for the read to say, with the same refusal for a theme and any other context.
 */
export function readContext(theme: unknown, context: unknown): ReadContext | ReadContext[] | undefined {
  if (theme !== undefined && context !== undefined)
    throw new UsageError('--theme and --context both name a context; give one. --theme dark is --context theme=dark.', undefined, 'conflicting-options');
  if (theme !== undefined) return { modifier: THEME_MODIFIER, name: String(theme) };
  if (context === undefined) return undefined;
  if (!Array.isArray(context)) return oneContext(context);
  const contexts = context.map(oneContext);
  const repeated = contexts.find((one, i) => contexts.findIndex((other) => other.modifier === one.modifier) !== i);
  if (repeated)
    throw new UsageError(`--context names modifier "${repeated.modifier}" more than once; a combination takes one context of each modifier.`, undefined, 'invalid-option-value');
  return contexts;
}

function oneContext(context: unknown): ReadContext {
  const text = String(context);
  const at = text.indexOf('=');
  const [modifier, name] = at < 0 ? [text, ''] : [text.slice(0, at), text.slice(at + 1)];
  if (!modifier || !name) throw new UsageError(`--context takes modifier=name, such as surface=landing; got "${text}".`, undefined, 'invalid-option-value');
  return { modifier, name };
}

/** " (theme dark)" or " (context surface=landing)" for the line of a text answer that was resolved in a context, and nothing for the default tokens. */
export const contextNote = (answer: { theme?: string; context?: string }): string =>
  answer.theme ? ` (theme ${answer.theme})` : answer.context ? ` (context ${answer.context})` : '';

/** Runs a lookup. A token that is not there, or not a color, is a wrong use of the command line: exit 2, nothing printed on standard output. */
export function asked<T>(lookup: () => T): T {
  try {
    return lookup();
  } catch (error) {
    if (error instanceof LookupError) throw new UsageError(error.message, undefined, 'unknown-token');
    throw error;
  }
}

/** The one JSON document `--json` prints: `command` and `passed` first, as `check --json` does. */
export function printJson(command: string, passed: boolean | undefined, body: object): void {
  // `passed` is left out when the command measures and does not judge (`contrast`)
  process.stdout.write(`${JSON.stringify({ command, ...(passed !== undefined && { passed }), ...body }, null, 2)}\n`);
}

/** A list of "label  value" lines, the labels lined up. */
export function printRows(rows: [string, string | undefined][], indent = '  '): void {
  const shown = rows.filter((row): row is [string, string] => row[1] !== undefined);
  const width = Math.max(0, ...shown.map(([label]) => label.length));
  for (const [label, value] of shown) console.log(`${indent}${pc.dim(label.padEnd(width))}  ${value}`);
}
