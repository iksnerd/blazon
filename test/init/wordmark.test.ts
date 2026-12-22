import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runInit } from '../../src/cli/commands/init.js';
import { starterFileFindings, starterLogoFindings } from '../../src/core/starter.js';
import { tempDir } from '../support/project';

afterEach(() => vi.restoreAllMocks());

const LOGOS = ['placeholder-dark.svg', 'placeholder-light.svg'];

async function init(options: Parameters<typeof runInit>[1]): Promise<string> {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const dir = path.join(tempDir(), 'brand');
  await runInit(dir, options);
  return dir;
}

const logo = (dir: string, file: string) => fs.readFileSync(path.join(dir, 'assets/logos', file), 'utf8');

describe('the placeholder wordmark', () => {
  it("carries the brand's name, escaped, and widens for a long one", async () => {
    const short = await init({ name: 'Acme' });
    const long = await init({ name: 'Acme <Heavy> & Sons Manufacturing' });
    for (const file of LOGOS) {
      expect(logo(short, file)).toContain('>Acme</text>');
      expect(logo(long, file)).toContain('>Acme &lt;Heavy&gt; &amp; Sons Manufacturing</text>');
    }
    const width = (dir: string) => Number(/viewBox="0 0 (\d+) 40"/.exec(logo(dir, LOGOS[0]!))![1]);
    expect(width(long)).toBeGreaterThan(width(short));
  });

  it('is still reported as the placeholder, since only the name is filled in', async () => {
    const dir = await init({ name: 'Acme' });
    const file = 'assets/logos/placeholder-light.svg';
    expect(starterLogoFindings(dir, [file]).map((f) => f.code)).toEqual(['starter-logo-unchanged']);
    const unchanged = starterFileFindings(dir, { docs: 'docs', tokens: 'tokens', assets: 'assets' }).map((f) => f.path);
    expect(unchanged).toContain(file);
  });

  it('is left as the template says when no name is given', async () => {
    const dir = await init({});
    expect(logo(dir, LOGOS[0]!)).toContain('>Your brand</text>');
  });
});
