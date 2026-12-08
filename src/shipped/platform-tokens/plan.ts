import { sameColor, readColor, type Rgba } from './colors.js';
import { inContext, type BrandRead, type ContextRead, type TokenRead } from './brand.js';
import { readDimension } from './dimensions.js';
import { nameTokens, type Kind, type Style } from './names.js';
import { readBezier, readDuration, readGradient, type GradientStop } from './motion.js';
import { readFamily, readTextStyle, readWeight, type Family, type TextStyle } from './typography.js';
import { OptionError } from '../shared/plugin.js';
import { finding, underPrefix, type Finding, type Options } from './options.js';

// What the plugin writes, decided once for every platform: the color and dimension tokens in path order, each with its name on each platform,
// the dark value of a color that differs in the dark context, and the findings for everything left out or changed on the way.

export interface PlannedColor {
  path: string;
  light: Rgba;
  /** Present only when the dark context gives this color another value */
  dark?: Rgba;
  android: string;
  swift: string;
  kotlin: string;
}

export interface PlannedDimension {
  path: string;
  dp: number;
  android: string;
  swift: string;
  kotlin: string;
}

/** A font family, by name: a file the app bundles, never one blazon writes */
export interface PlannedFamily {
  path: string;
  /** The first name that is not a generic family, else the generic one */
  name: string;
  /** The generic family in the stack (`sans-serif`), the platform's face until the app sets the font */
  generic?: string;
  android: string;
  swift: string;
  kotlin: string;
}

export interface PlannedWeight {
  path: string;
  /** 100 to 900 */
  weight: number;
  android: string;
  swift: string;
  kotlin: string;
}

export interface PlannedGradient {
  path: string;
  stops: Omit<GradientStop, 'clamped'>[];
  android: string;
  swift: string;
  kotlin: string;
}

export interface PlannedDuration {
  path: string;
  /** Milliseconds, to three places */
  ms: number;
  android: string;
  swift: string;
  kotlin: string;
}

export interface PlannedEasing {
  path: string;
  /** x1, y1, x2, y2 */
  points: [number, number, number, number];
  android: string;
  swift: string;
  kotlin: string;
}

export interface PlannedType extends Omit<TextStyle, 'family'> {
  path: string;
  family?: PlannedFamily;
  android: string;
  swift: string;
  kotlin: string;
}

export interface Plan {
  colors: PlannedColor[];
  dimensions: PlannedDimension[];
  families: PlannedFamily[];
  weights: PlannedWeight[];
  types: PlannedType[];
  gradients: PlannedGradient[];
  durations: PlannedDuration[];
  easings: PlannedEasing[];
  /** The context used as the dark appearance, when there is one */
  dark?: string;
  prefix: string;
  findings: Finding[];
}

const STYLES: [Style, string][] = [
  ['android', 'Android'],
  ['swift', 'Swift'],
  ['kotlin', 'Kotlin'],
];
const PLATFORM_OF: Record<Style, Options['platforms'][number]> = { android: 'android', swift: 'ios', kotlin: 'compose' };

const WRITTEN = new Set(['color', 'dimension', 'border', 'typography', 'fontFamily', 'fontWeight', 'gradient', 'duration', 'cubicBezier']);

const isComposite = (value: unknown): value is { width?: unknown; style?: unknown } => typeof value === 'object' && value !== null && !Array.isArray(value) && 'width' in value;

/** The width of a border token in dp: the `width` of its composite value, or the value itself when it is a plain dimension */
const borderWidth = (token: TokenRead): number | undefined =>
  isComposite(token.resolved) ? readDimension(token.resolved.width, undefined) : readDimension(token.resolved, token.value);

const byPath = (a: { path: string }, b: { path: string }): number => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? '' : 's'}`;

/** The context that is the dark appearance: the one the option names, else the one named `dark`; none, or a finding when two modifiers have one */
function darkContext(contexts: ContextRead[], options: Options, findings: Finding[]): ContextRead | undefined {
  const name = options.dark ?? 'dark';
  const matches = contexts.filter((item) => item.context === name);
  if (matches.length > 1) {
    const modifiers = matches.map((item) => item.modifier).sort();
    findings.push(
      finding('dark-ambiguous', 'warning', 'contexts', `${modifiers.join(' and ')} each have a context named ${name}, so no dark values were written; rename one of them`),
    );
    return undefined;
  }
  return matches[0];
}

/** The tokens `include` and `exclude` leave, and an info finding for each entry that matched no token of the brand (a typo shows) */
function filterTokens(tokens: TokenRead[], options: Options, findings: Finding[]): { kept: TokenRead[]; keep: (path: string) => boolean } {
  const { include, exclude } = options;
  const keep = (path: string): boolean => (!include || include.some((prefix) => underPrefix(path, prefix))) && !(exclude ?? []).some((prefix) => underPrefix(path, prefix));
  for (const [key, list] of [
    ['include', include],
    ['exclude', exclude],
  ] as const)
    for (const prefix of list ?? [])
      if (!tokens.some((token) => underPrefix(token.path, prefix)))
        findings.push(
          finding(
            'filter-unmatched',
            'info',
            `options.${key}`,
            `${key} ${JSON.stringify(prefix)} matches no token of the brand: check the spelling (it matches a whole name or a group of names, not part of a name)`,
          ),
        );
  return { kept: tokens.filter((token) => keep(token.path)), keep };
}

/** The tokens to write, their names, and what was said about each. */
export function planTokens(whole: BrandRead, options: Options): Plan {
  const findings: Finding[] = [];
  const brand = options.context ? inContext(whole, options.context.modifier, options.context.name) : whole;
  const all = [...brand.tokens].sort(byPath);
  const { kept, keep } = filterTokens(all, options, findings);
  const tokens = kept;

  const skipped = new Map<string, number>();
  for (const token of tokens) if (!WRITTEN.has(token.type)) skipped.set(token.type || 'untyped', (skipped.get(token.type || 'untyped') ?? 0) + 1);
  if (skipped.size) {
    const total = [...skipped.values()].reduce((sum, n) => sum + n, 0);
    const list = [...skipped].sort(([a], [b]) => (a < b ? -1 : 1)).map(([type, n]) => `${type} (${n})`);
    findings.push(
      finding(
        'tokens-skipped',
        'info',
        'tokens',
        `${count(total, 'token')} not written: this plugin writes color, dimension, typography, fontFamily, fontWeight, gradient, duration and cubicBezier tokens, and the width of border tokens, only. Skipped types: ${list.join(', ')}`,
      ),
    );
  }

  const colors = new Map<string, Rgba>();
  const dimensions = new Map<string, number>();
  const readColorToken = (token: TokenRead, where = ''): Rgba | undefined => {
    const read = readColor(typeof token.resolved === 'string' ? token.resolved : token.value);
    if (!read) {
      findings.push(
        finding('color-unreadable', 'warning', token.path, `${token.path}${where} is not a color the plugin can read (${JSON.stringify(token.value)}), so it was left out`),
      );
      return undefined;
    }
    if (read.clamped)
      findings.push(finding('color-out-of-gamut', 'warning', token.path, `${token.path}${where} is outside sRGB (${JSON.stringify(token.value)}), so each channel was clamped`));
    return read.color;
  };
  for (const token of tokens) {
    if (token.type === 'color') {
      const color = readColorToken(token);
      if (color) colors.set(token.path, color);
    } else if (token.type === 'dimension') {
      const amount = readDimension(token.resolved, token.value);
      if (amount === undefined)
        findings.push(finding('dimension-unreadable', 'warning', token.path, `${token.path} is not a px or rem dimension (${JSON.stringify(token.value)}), so it was left out`));
      else dimensions.set(token.path, amount);
    } else if (token.type === 'border') {
      const amount = borderWidth(token);
      if (amount === undefined) {
        findings.push(
          finding('dimension-unreadable', 'warning', token.path, `${token.path} has no border width in px or rem (${JSON.stringify(token.value)}), so it was left out`),
        );
        continue;
      }
      dimensions.set(`${token.path}.width`, amount);
      const style = isComposite(token.resolved) ? token.resolved.style : undefined;
      if (style !== undefined && style !== 'solid')
        findings.push(
          finding(
            'border-style-dropped',
            'info',
            token.path,
            `${token.path} has the style ${typeof style === 'string' ? JSON.stringify(style) : 'a custom stroke style'}, which has no equivalent in these files: only its width was written, as ${token.path}.width`,
          ),
        );
    }
  }

  // Typography: families first, so a text style takes the name of the fontFamily token that has its family
  const unreadable = (token: TokenRead, reason: string) => findings.push(finding('typography-unreadable', 'warning', token.path, `${token.path} ${reason}, so it was left out`));
  const families = new Map<string, { path: string; name: string; generic?: string }>();
  const familyOf = (family: Family, path: string) => {
    const name = family.name ?? family.generic!;
    const known = families.get(name);
    if (known) return known;
    const made = { path, name, ...(family.generic && { generic: family.generic }) };
    families.set(name, made);
    return made;
  };
  const weights = new Map<string, number>();
  for (const token of tokens) {
    if (token.type === 'fontFamily') {
      const family = readFamily(token.resolved ?? token.value);
      if (typeof family === 'string') unreadable(token, family);
      else familyOf(family, token.path);
    } else if (token.type === 'fontWeight') {
      const weight = readWeight(token.resolved ?? token.value);
      if (weight === undefined) unreadable(token, `has a weight that is not a number from 1 to 1000 or a weight name (${JSON.stringify(token.value)})`);
      else weights.set(token.path, weight);
    }
  }
  const styles = new Map<string, { style: TextStyle; family?: { path: string; name: string; generic?: string } }>();
  for (const token of tokens) {
    if (token.type !== 'typography') continue;
    const style = readTextStyle(token.resolved);
    if (typeof style === 'string') unreadable(token, style);
    else styles.set(token.path, { style, ...(style.family && { family: familyOf(style.family, `${token.path}.fontFamily`) }) });
  }

  // Motion: gradients, durations and easing curves, each read from its resolved value
  const gradients = new Map<string, GradientStop[]>();
  const durations = new Map<string, number>();
  const easings = new Map<string, [number, number, number, number]>();
  const unreadableMotion = (token: TokenRead, code: 'gradient-unreadable' | 'motion-unreadable', reason: string) =>
    findings.push(finding(code, 'warning', token.path, `${token.path} ${reason}, so it was left out`));
  for (const token of tokens) {
    const value = token.resolved ?? token.value;
    if (token.type === 'gradient') {
      const stops = readGradient(value);
      if (typeof stops === 'string') unreadableMotion(token, 'gradient-unreadable', stops);
      else {
        if (stops.some((stop) => stop.clamped))
          findings.push(
            finding('color-out-of-gamut', 'warning', token.path, `${token.path} has a stop outside sRGB (${JSON.stringify(token.value)}), so each channel was clamped`),
          );
        gradients.set(token.path, stops);
      }
    } else if (token.type === 'duration') {
      const ms = readDuration(value);
      if (ms === undefined) unreadableMotion(token, 'motion-unreadable', `is not a duration in ms or s (${JSON.stringify(token.value)})`);
      else durations.set(token.path, ms);
    } else if (token.type === 'cubicBezier') {
      const points = readBezier(value);
      if (typeof points === 'string') unreadableMotion(token, 'motion-unreadable', points);
      else easings.set(token.path, points);
    }
  }

  const context = darkContext(brand.contexts, options, findings);
  if (context && options.context?.modifier === context.modifier)
    throw new OptionError(
      `context ${options.context.modifier}=${options.context.name} and the dark context ${context.modifier}=${context.context} belong to the same modifier "${context.modifier}", so the dark values would overlay a context of their own kind; name a context of another modifier, or set dark to a context of another modifier`,
    );
  const darks = new Map<string, Rgba>();
  if (context) {
    const unmatched: string[] = [];
    let dimensionsChanged = 0;
    for (const token of [...context.tokens].filter((item) => keep(item.path)).sort(byPath)) {
      if (token.type === 'color') {
        const light = colors.get(token.path);
        if (!light) {
          unmatched.push(token.path);
          continue;
        }
        const dark = readColorToken(token, ` in ${context.context}`);
        if (dark && !sameColor(light, dark)) darks.set(token.path, dark);
      } else if (token.type === 'dimension') {
        const light = dimensions.get(token.path);
        if (light !== undefined && readDimension(token.resolved, token.value) !== light) dimensionsChanged++;
      } else if (token.type === 'border') {
        const light = dimensions.get(`${token.path}.width`);
        if (light !== undefined && borderWidth(token) !== light) dimensionsChanged++;
      }
    }
    if (unmatched.length)
      findings.push(
        finding(
          'dark-unmatched',
          'warning',
          'contexts',
          `${context.context} sets ${count(unmatched.length, 'color')} that the main tokens do not have, so ${unmatched.length === 1 ? 'it was' : 'they were'} left out: ${unmatched.join(', ')}`,
        ),
      );
    if (dimensionsChanged)
      findings.push(
        finding(
          'dark-dimensions-ignored',
          'info',
          'contexts',
          `${context.context} changes ${count(dimensionsChanged, 'dimension token')}; dimensions are written once, with the main values`,
        ),
      );
    if (!darks.size) findings.push(finding('dark-empty', 'info', 'contexts', `${context.context} changes no color token, so no dark values were written`));
  }

  if (!colors.size && !dimensions.size && !styles.size && !weights.size && !families.size && !gradients.size && !durations.size && !easings.size)
    findings.push(finding('no-tokens', 'warning', 'tokens', 'the brand has no color, dimension, typography, gradient or motion token to write'));

  // Names per platform; a note is a finding only for a platform that is written
  const named = (kind: Kind, paths: string[]) => {
    const result = new Map<string, Record<Style, string>>(paths.map((path) => [path, { android: '', swift: '', kotlin: '' }]));
    for (const [style, label] of STYLES) {
      for (const item of nameTokens(paths, style, kind, options.prefix)) {
        result.get(item.path)![style] = item.name;
        if (!item.note || !options.platforms.includes(PLATFORM_OF[style])) continue;
        findings.push(
          item.note.why === 'reserved'
            ? finding(
                'name-reserved',
                'warning',
                item.path,
                `${label} cannot use ${JSON.stringify(item.name.replace(/(_token|Token)$/, ''))} as a name, so ${item.path} is ${item.name} there`,
              )
            : finding('name-collision', 'warning', item.path, `${label} name for ${item.path} is the same as ${item.note.with}'s, so it is ${item.name} there`),
        );
      }
    }
    return result;
  };
  const colorNames = named('color', [...colors.keys()]);
  const dimensionNames = named('dimension', [...dimensions.keys()]);
  const familyNames = named(
    'font',
    [...families.values()].map((family) => family.path),
  );
  const typeNames = named('type', [...styles.keys()]);
  const gradientNames = named('gradient', [...gradients.keys()]);
  // A duration is an Android <integer>, as a weight is: one namespace, so one numbering
  const integerNames = named('weight', [...weights.keys(), ...durations.keys()]);
  const easingNames = named('easing', [...easings.keys()]);
  const plannedFamilies: PlannedFamily[] = [...families.values()].sort(byPath).map((family) => ({ ...family, ...familyNames.get(family.path)! }));
  const familyByPath = new Map(plannedFamilies.map((family) => [family.path, family]));

  return {
    colors: [...colors]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([path, light]) => ({ path, light, ...(darks.has(path) && { dark: darks.get(path)! }), ...colorNames.get(path)! })),
    dimensions: [...dimensions].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, amount]) => ({ path, dp: amount, ...dimensionNames.get(path)! })),
    families: plannedFamilies,
    weights: [...weights].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, weight]) => ({ path, weight, ...integerNames.get(path)! })),
    types: [...styles]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([path, { style, family }]) => {
        const { family: _family, ...rest } = style;
        return { path, ...rest, ...(family && { family: familyByPath.get(family.path)! }), ...typeNames.get(path)! };
      }),
    gradients: [...gradients]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([path, stops]) => ({ path, stops: stops.map(({ color, position }) => ({ color, position })), ...gradientNames.get(path)! })),
    durations: [...durations].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, ms]) => ({ path, ms, ...integerNames.get(path)! })),
    easings: [...easings].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, points]) => ({ path, points, ...easingNames.get(path)! })),
    ...(context && { dark: context.context }),
    prefix: options.prefix,
    findings,
  };
}
