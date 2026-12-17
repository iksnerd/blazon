import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { logoConfig } from '../../support/helpers.js';
import { compileBlazonData } from '../../../src/core/index.js';
import { inferTheme, CONVENTIONAL_ROLES } from '../../../src/core/tokens/theme.js';
import { resolveConfig } from '../../../src/core/config/validate.js';
import type { ParsedTokens } from '../../../src/types/index.js';
import { tempDir } from '../../support/project';

// Roles for what a brand shapes in its controls: corner of a button, a gradient fill, type weights, tracking and motion.
// All optional; a brand that names none of them gets the viewer it had before.

const NEW_ROLES = [
  'buttonRadius',
  'accentGradient',
  'displayWeight',
  'bodyWeight',
  'displayTracking',
  'labelTracking',
  'captionSize',
  'sectionGap',
  'motionDuration',
  'motionEasing',
] as const;

const color = (value: string) => ({ $type: 'color', $value: value });
const px = (value: number) => ({ $type: 'dimension', $value: { value, unit: 'px' } });
const stops = {
  $type: 'gradient',
  $value: [
    { color: '#FF8A00', position: 0 },
    { color: '#E8431A', position: 1 },
  ],
};

function project(tokens: Record<string, unknown>, theme?: Record<string, string>): { dir: string; theme?: Record<string, string> } {
  const dir = tempDir();
  fs.mkdirSync(path.join(dir, 'tokens'));
  fs.writeFileSync(path.join(dir, 'tokens/all.json'), JSON.stringify(tokens));
  fs.writeFileSync(path.join(dir, 'blazon.json'), '{"logo": "./logo.svg"}\n');
  logoConfig(dir);
  return { dir, theme };
}

const compile = ({ dir, theme }: { dir: string; theme?: Record<string, string> }) => compileBlazonData({ ...logoConfig(dir), ...(theme && { theme }) }, dir);

const base = { surface: { background: color('#ffffff') }, text: { primary: color('#111111') }, interactive: { primary: color('#e8431a') }, radius: { default: px(0) } };

describe('conventional names of the control roles', () => {
  it('takes each from its conventional token and says where from', async () => {
    const data = await compile(
      project({
        ...base,
        radius: { default: px(0), button: px(999) },
        gradient: { cta: stops },
        font: { weight: { display: { $type: 'fontWeight', $value: 700 }, body: { $type: 'fontWeight', $value: 400 } }, tracking: { display: px(0) } },
        motion: { duration: { move: { $type: 'duration', $value: { value: 240, unit: 'ms' } } }, easing: { standard: { $type: 'cubicBezier', $value: [0.2, 0, 0, 1] } } },
      }),
    );
    expect(data.theme).toMatchObject({
      buttonRadius: '999px',
      accentGradient: expect.stringMatching(/^linear-gradient\(180deg, #FF8A00 0%, #E8431A 100%\)$/i),
      displayWeight: '700',
      bodyWeight: '400',
      displayTracking: '0px',
      motionDuration: '240ms',
      motionEasing: 'cubic-bezier(0.2, 0, 0, 1)',
    });
    expect(data.themeTokens).toMatchObject({
      buttonRadius: 'radius.button',
      accentGradient: 'gradient.cta',
      displayWeight: 'font.weight.display',
      motionEasing: 'motion.easing.standard',
    });
    expect(data.findings.find((f) => f.code === 'theme-inferred')!.message).toMatch(/buttonRadius = \{radius\.button\}/);
  });

  it('looks for the names in order, and the gradient in cta, button, accent', () => {
    const byPath = (entries: Record<string, { type: string; value: string }>) => ({ byPath: new Map(Object.entries(entries)) }) as unknown as Pick<ParsedTokens, 'byPath'>;
    expect(CONVENTIONAL_ROLES.accentGradient.paths).toEqual(['gradient.cta', 'gradient.button', 'gradient.accent']);
    expect(CONVENTIONAL_ROLES.buttonRadius.paths).toEqual(['radius.button']);
    expect(CONVENTIONAL_ROLES.displayWeight.paths).toEqual(['font.weight.display', 'font.weight.heading']);
    expect(CONVENTIONAL_ROLES.bodyWeight.paths).toEqual(['font.weight.body', 'font.weight.text']);
    expect(CONVENTIONAL_ROLES.motionDuration.paths).toEqual(['motion.duration.move', 'motion.duration.base']);
    expect(CONVENTIONAL_ROLES.motionEasing.paths).toEqual(['motion.easing.standard']);
    expect(CONVENTIONAL_ROLES.labelTracking.paths).toEqual(['font.tracking.label', 'letterSpacing.label']);
    expect(CONVENTIONAL_ROLES.captionSize.paths).toEqual(['font.size.caption', 'fontSize.caption']);
    expect(CONVENTIONAL_ROLES.sectionGap.paths).toEqual(['space.section', 'spacing.section']);
    expect(CONVENTIONAL_ROLES.displayTracking.paths).toEqual(['font.tracking.display', 'font.tracking.heading', 'letterSpacing.display']);
    const inferred = inferTheme(byPath({ 'gradient.accent': { type: 'gradient', value: 'A' }, 'gradient.button': { type: 'gradient', value: 'B' } }));
    expect(inferred.values.accentGradient).toBe('B');
    expect(inferred.from.accentGradient).toBe('gradient.button');
  });

  it('does not read radius.pill, a name other brands use for badges and chips, nor font.weight.regular', async () => {
    const data = await compile(
      project({
        ...base,
        radius: { default: px(0), pill: px(999) },
        font: { weight: { regular: { $type: 'fontWeight', $value: 400 }, bold: { $type: 'fontWeight', $value: 700 } } },
      }),
    );
    expect(data.theme.buttonRadius).toBeUndefined();
    expect(data.theme.bodyWeight).toBeUndefined();
    expect(data.theme.displayWeight).toBeUndefined();
  });

  it('ignores a token of the wrong type', async () => {
    const data = await compile(project({ ...base, radius: { default: px(0), button: color('#ff0000') }, gradient: { cta: color('#ff0000') } }));
    expect(data.theme.buttonRadius).toBeUndefined();
    expect(data.theme.accentGradient).toBeUndefined();
  });

  it('gives a brand with none of them the same roles as before', async () => {
    const data = await compile(project(base));
    expect(Object.keys(data.theme).sort()).toEqual(['accent', 'background', 'radius', 'text']);
    for (const role of NEW_ROLES) expect(data.theme).not.toHaveProperty(role);
    expect(data.themeTokens).toEqual({ background: 'surface.background', text: 'text.primary', accent: 'interactive.primary', radius: 'radius.default' });
  });
});

describe('the control roles in a theme block', () => {
  const tokens = { ...base, radius: { default: px(0), pill: px(999) }, gradient: { hero: stops } };

  it('are mapped to any token path', async () => {
    const data = await compile(project(tokens, { accent: 'interactive.primary', buttonRadius: 'radius.pill', accentGradient: 'gradient.hero' }));
    expect(data.theme.buttonRadius).toBe('999px');
    expect(data.theme.accentGradient).toMatch(/^linear-gradient\(/);
    expect(data.findings.some((f) => f.code === 'theme-unresolved')).toBe(false);
  });

  it('turn inference off like every other entry, so a block without them has none', async () => {
    const data = await compile(project({ ...tokens, radius: { default: px(0), button: px(8) } }, { accent: 'interactive.primary' }));
    expect(data.theme.buttonRadius).toBeUndefined();
  });

  it('are known to the config check, and an unknown role is still refused', () => {
    const known = (role: string) => resolveConfig({ theme: { [role]: 'a.b' } }).problems.filter((m) => /unknown role/.test(m.message));
    for (const role of NEW_ROLES) expect(known(role)).toEqual([]);
    expect(known('buttonRadiusX')).toHaveLength(1);
  });
});
