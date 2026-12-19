import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCheck } from '../../src/cli/commands/check.js';
import { starterProject } from '../support/init-project.js';

// A token source that fails to load leaves the brand with no tokens, so every page that places a token and every theme role
// reports a missing token. The text names the failed source first and counts the rest, instead of burying it among them.

afterEach(() => vi.restoreAllMocks());

// eslint-disable-next-line no-control-regex
const stripColor = (text: string): string => text.replace(/\u001b\[[0-9;]*m/g, '');

async function checkText(dir: string): Promise<{ lines: string[]; errorCount: number }> {
  const printed: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => void printed.push(stripColor(args.join(' '))));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { findings } = await runCheck(dir, false, { plugins: false });
  return { lines: printed.join('\n').split('\n'), errorCount: findings.filter((f) => f.severity === 'error').length };
}

describe('blazon check when a token file is gone', () => {
  it('prints the failed source first and folds the errors that follow from it into a count', async () => {
    const dir = await starterProject();
    fs.rmSync(path.join(dir, 'tokens/colors.json'));
    const { lines, errorCount } = await checkText(dir);

    const errorLines = lines.filter((line) => line.includes('ERROR') && !line.includes('follow from this'));
    expect(errorLines[0]).toContain('[resolver-invalid]');
    expect(errorLines.length).toBeLessThan(errorCount);
    expect(errorLines.some((line) => line.includes('[directive-invalid]'))).toBe(false);
    expect(lines.join('\n')).toMatch(/\d+ more errors? follow from this; fix the error above first, then run check again/);
    // The count is exact: what is shown plus what is folded is every error
    const folded = Number(lines.join('\n').match(/(\d+) more errors? follow/)![1]);
    expect(errorLines.length + folded).toBe(errorCount);
  });

  it('folds nothing when a brand has tokens and one unrelated error', async () => {
    const dir = await starterProject();
    const page = path.join(dir, 'docs/03-color.md');
    fs.appendFileSync(page, '\n<!-- blazon:tokens nothing.here -->\n');
    const { lines } = await checkText(dir);

    expect(lines.filter((line) => line.includes('ERROR')).some((line) => line.includes('[directive-invalid]'))).toBe(true);
    expect(lines.join('\n')).not.toMatch(/follow from this/);
  });
});
