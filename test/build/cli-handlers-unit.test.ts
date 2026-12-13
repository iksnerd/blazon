import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { UsageError } from '../../src/cli/errors';
import { canUseHandler } from '../../src/cli/handlers/can';
import { getFontsHandler } from '../../src/cli/handlers/fonts';
import { getLogoHandler } from '../../src/cli/handlers/logo';
import { getRulesHandler, ruleLines } from '../../src/cli/handlers/rules';
import { starterProject } from '../support/init-project';

// The `can`, `rules`, `fonts` and `logo` handlers, called in this process on the starter brand (cli-read-rules-can and cli-read-brand run them through the CLI).

let dir: string;
beforeAll(async () => {
  dir = await starterProject();
}, 120_000);

let out: string;
beforeEach(() => {
  out = '';
  vi.stubEnv('NO_COLOR', '1');
  vi.spyOn(console, 'log').mockImplementation((...parts: unknown[]) => void (out += `${parts.join(' ')}\n`));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => ((out += String(chunk)), true));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

const codeOf = async (run: () => Promise<unknown>): Promise<string | undefined> => {
  try {
    await run();
  } catch (error) {
    if (error instanceof UsageError) return error.code;
    throw error;
  }
  return undefined;
};

describe('canUseHandler', () => {
  it('allows a pair the brand lists: status 0, the answer as the body, "allowed" in the text', async () => {
    const outcome = await canUseHandler({ fg: 'text.primary', bg: 'surface.canvas' }, { dir });
    expect(outcome).toMatchObject({ command: 'can', passed: true, status: 0, body: { allowed: true, fg: 'text.primary', bg: 'surface.canvas', role: 'text' } });
    outcome.text();
    expect(out).toContain('allowed  text.primary as text on surface.canvas');
  });

  it('denies a pair the brand forbids: status 1 and the reason in the text', async () => {
    const outcome = await canUseHandler({ fg: 'color.signal.orange', bg: 'surface.canvas' }, { dir });
    expect(outcome).toMatchObject({ passed: false, status: 1, body: { allowed: false } });
    outcome.text();
    expect(out).toContain('denied  color.signal.orange as text on surface.canvas');
    expect(out).toContain((outcome.body as { reason: string }).reason);
  });

  it('says "a non-text element" for --role ui', async () => {
    const outcome = await canUseHandler({ fg: 'text.primary', bg: 'surface.canvas', role: 'ui' }, { dir });
    outcome.text();
    expect(out).toContain('as a non-text element (--role ui) on surface.canvas');
  });

  it('answers each --pair, and is allowed only when every pair is', async () => {
    const outcome = await canUseHandler({ pairs: ['text.primary:surface.canvas', 'color.signal.orange:surface.canvas'] }, { dir });
    expect(outcome.status).toBe(1);
    expect(outcome.passed).toBe(false);
    const body = outcome.body as { allowed: boolean; results: { allowed: boolean; fg: string }[] };
    expect(body.allowed).toBe(false);
    expect(body.results.map((r) => [r.fg, r.allowed])).toEqual([
      ['text.primary', true],
      ['color.signal.orange', false],
    ]);
    outcome.text();
    expect(out.match(/allowed|denied/g)).toHaveLength(2);
  });

  it('takes a single --pair given as a string, not a list', async () => {
    const outcome = await canUseHandler({ pairs: 'text.primary:surface.canvas' }, { dir });
    expect((outcome.body as { results: unknown[] }).results).toHaveLength(1);
  });

  it('leaves the checks out of the answer with --no-verbose', async () => {
    const loud = await canUseHandler({ fg: 'text.primary', bg: 'surface.canvas' }, { dir });
    const quiet = await canUseHandler({ fg: 'text.primary', bg: 'surface.canvas', verbose: false }, { dir });
    expect((loud.body as { checks?: unknown[] }).checks?.length).toBeGreaterThan(0);
    expect((quiet.body as { checks?: unknown[] }).checks ?? []).toHaveLength(0);
  });

  it.each([
    ['both fg/bg and --pair', { fg: 'a', bg: 'b', pairs: ['a:b'] }, 'conflicting-options'],
    ['neither fg/bg nor --pair', {}, 'missing-argument'],
    ['only fg', { fg: 'text.primary' }, 'missing-argument'],
    ['a pair without a colon', { pairs: ['text.primary'] }, 'invalid-option-value'],
    ['a pair with three parts', { pairs: ['a:b:c'] }, 'invalid-option-value'],
    ['a pair with an empty side', { pairs: ['a:'] }, 'invalid-option-value'],
    ['an alpha above 1', { fg: 'text.primary', bg: 'surface.canvas', alpha: 2 }, 'invalid-option-value'],
    ['an alpha that is not a number', { fg: 'text.primary', bg: 'surface.canvas', alpha: 'half' }, 'invalid-option-value'],
    ['an empty alpha', { fg: 'text.primary', bg: 'surface.canvas', alpha: ' ' }, 'invalid-option-value'],
    ['a theme and a context', { fg: 'a', bg: 'b', theme: 'dark', context: 'surface=x' }, 'conflicting-options'],
    ['an unknown token', { fg: 'nothing.here', bg: 'surface.canvas' }, 'unknown-token'],
  ])('refuses %s with %s as the code', async (_label, args, code) => {
    expect(await codeOf(() => canUseHandler(args, { dir }))).toBe(code);
  });

  it('refuses more pairs than one call may carry', async () => {
    const many = Array.from({ length: 1000 }, () => 'text.primary:surface.canvas');
    expect(await codeOf(() => canUseHandler({ pairs: many }, { dir }))).toBe('invalid-option-value');
  });

  it('takes an alpha typed as text, and an alpha of 0 as a number', async () => {
    expect((await canUseHandler({ fg: 'text.primary', bg: 'surface.canvas', alpha: '0.5' }, { dir })).body).toBeDefined();
    expect((await canUseHandler({ fg: 'text.primary', bg: 'surface.canvas', alpha: 0 }, { dir })).body).toBeDefined();
  });
});

describe('getRulesHandler', () => {
  it('describes the whole brand when no path is given', async () => {
    const outcome = await getRulesHandler({}, { dir });
    expect(outcome).toMatchObject({ command: 'rules', passed: true, status: 0, body: { path: '', kind: 'brand' } });
    outcome.text();
    expect(out).toContain('text group');
  });

  it('describes a group by the rules at and under it', async () => {
    const outcome = await getRulesHandler({ path: 'text' }, { dir });
    expect(outcome.body).toMatchObject({ path: 'text', kind: 'group', entries: [{ at: 'text', kind: 'group', role: 'text' }] });
    outcome.text();
    expect(out).toContain('role   text');
  });

  it('describes a token by the rules that apply to it, each with where it is written', async () => {
    const outcome = await getRulesHandler({ path: 'text.primary' }, { dir });
    expect(outcome.body).toMatchObject({ path: 'text.primary', kind: 'token' });
    outcome.text();
    expect(out).toContain('text.primary');
    expect(out).toMatch(/role {6}text \(on /);
  });

  it('takes a path written with braces', async () => {
    expect((await getRulesHandler({ path: '{text.primary}' }, { dir })).body).toMatchObject({ path: 'text.primary', kind: 'token' });
  });

  it('refuses a path that is not there', async () => {
    const empty = await getRulesHandler({ path: 'text.primary.nothing' }, { dir }).catch((error: unknown) => error);
    expect(empty).toBeInstanceOf(UsageError);
    expect((empty as UsageError).code).toBe('unknown-token');
  });
});

describe('ruleLines', () => {
  const from = 'text.primary';
  it('writes one line for each kind of rule, each with where it is written', () => {
    const lines = ruleLines({
      role: { value: 'text', from },
      usage: { deny: ['fill'], allow: ['text'], from },
      pairs: [{ fg: 'a', bg: 'b', min: 'AA', as: 'fg', from }],
      logo: { deny: ['photo'], reason: 'busy', from },
      review: { status: 'approved', by: 'Ana', at: '2026-01-01', from },
    } as never);
    expect(lines).toEqual([
      'role      text (on text.primary)',
      'usage     deny fill; allow text (on text.primary)',
      'pair      a on b, AA, this token is the text (on text.primary)',
      'logo      deny photo: busy (on text.primary)',
      'review    approved by Ana on 2026-01-01 (on text.primary)',
    ]);
  });

  it('writes "background" for a token that is the bg of the pair, and nothing for no rules', () => {
    expect(ruleLines({ pairs: [{ fg: 'a', bg: 'b', min: 'AA', as: 'bg', from }] } as never)).toEqual(['pair      a on b, AA, this token is the background (on text.primary)']);
    expect(ruleLines({ pairs: [] } as never)).toEqual([]);
  });
});

describe('getFontsHandler', () => {
  it('lists what the brand loads and names, and prints it', async () => {
    const outcome = await getFontsHandler({}, { dir });
    const body = outcome.body as { stylesheets: string[]; families: { family: string }[] };
    expect(outcome).toMatchObject({ command: 'fonts', passed: true, status: 0 });
    expect(body.stylesheets.length).toBeGreaterThan(0);
    expect(body.families.map((f) => f.family)).toContain('IBM Plex Sans');
    outcome.text();
    expect(out).toContain('Loaded');
    expect(out).toContain('Named by the tokens');
    expect(out).toContain(`stylesheet  ${body.stylesheets[0]}`);
    expect(out).toContain('IBM Plex Sans');
  });

  it('prints @font-face css with --css, and carries it in the body', async () => {
    const outcome = await getFontsHandler({ css: true, base: '/fonts/' }, { dir });
    const fontFace = (outcome.body as { fontFace: string }).fontFace;
    expect(fontFace).toContain('@font-face');
    expect(fontFace).toContain('url("/fonts/');
    outcome.text();
    expect(out).toBe(fontFace);
  });

  it('refuses --base without --css', async () => {
    const error = await getFontsHandler({ base: '/f/' }, { dir }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UsageError);
    expect((error as UsageError).code).toBe('conflicting-options');
    expect((error as UsageError).fix).toBe('Add --css, or leave --base out.');
  });
});

describe('getLogoHandler', () => {
  it('lists the variants with their file and the rules of each asset', async () => {
    const outcome = await getLogoHandler({}, { dir });
    const body = outcome.body as { variants: { variant: string; file: string }[]; assets: { id: string }[]; pick?: unknown };
    expect(outcome).toMatchObject({ command: 'logo', passed: true, status: 0 });
    expect(body.variants.map((v) => v.variant)).toEqual(['onLight', 'onDark']);
    expect(body.pick).toBeUndefined();
    outcome.text();
    expect(out).toContain('Variants');
    for (const v of body.variants) expect(out).toContain(v.file);
    expect(out).toContain(body.assets[0]!.id);
    expect(out).not.toContain('Pick on');
  });

  it('picks the logo for a background with --on, and puts the pick in the body and the text', async () => {
    const outcome = await getLogoHandler({ on: 'surface.canvas' }, { dir });
    const pick = (outcome.body as { pick: Record<string, unknown> }).pick;
    expect(pick).toBeDefined();
    outcome.text();
    expect(out).toContain('Pick on surface.canvas');
    if ('refused' in pick) expect(out).toContain('none');
    else expect(out).toContain(`${pick.file as string}  `);
  });

  it('refuses a background that is not a token', async () => {
    expect(await codeOf(() => getLogoHandler({ on: 'nothing.here' }, { dir }))).toBe('unknown-token');
  });

  it('ignores --lockup when there is no --on', async () => {
    expect((await getLogoHandler({ lockup: 'stacked' }, { dir })).body).not.toHaveProperty('pick');
  });
});
