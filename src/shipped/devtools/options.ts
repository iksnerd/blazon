import { NAME } from './request.js';
import { findingFor, isObject, type Finding } from '../shared/plugin.js';
import { slug } from '../shared/slug.js';
import type { BrandRead } from './brand.js';

export const OUTPUTS = ['terminal', 'cli', 'banner', 'badges'] as const;
export type Output = (typeof OUTPUTS)[number];

export const BASE = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;
export const BRIGHT = ['brightBlack', 'brightRed', 'brightGreen', 'brightYellow', 'brightBlue', 'brightMagenta', 'brightCyan', 'brightWhite'] as const;
/** Every slot, in the order every file writes them */
export const SLOTS = [...BASE, ...BRIGHT, 'background', 'foreground', 'cursor', 'selection'] as const;
export type Slot = (typeof SLOTS)[number];
/** The slots the `ansi` option must name */
export const REQUIRED: readonly Slot[] = ['background', 'foreground', ...BASE];

export interface Banner {
  tagline: string;
  width: number;
  height: number;
}

export interface Badge {
  id: string;
  label: string;
  message: string;
  /** A color token path for the message part; absent, the theme's accent */
  color?: string;
}

export interface Options {
  /** The outputs to write, in the order terminal, cli, banner, badges */
  outputs: Output[];
  /** The file-name stem of the themes: the brand title as a slug unless given */
  name: string;
  /** The context that is the dark appearance as the option names it; absent, the context named `dark` if the brand has one */
  dark?: string;
  minContrast: number;
  /** A token path for every slot, the optional ones filled in; absent when the option is not given or is wrong */
  ansi?: Record<Slot, string>;
  banner?: Banner;
  badges?: Badge[];
}

const KEYS = ['outputs', 'name', 'dark', 'minContrast', 'ansi', 'banner', 'badges'];
export const MAX_BADGES = 20;
const BANNER_SIZE = { width: 1280, height: 320 };

export type { Finding };
export const finding = findingFor(NAME);
const invalid = (message: string): Finding => finding('option-invalid', 'error', 'options', message);

const between = (value: unknown, min: number, max: number): value is string => typeof value === 'string' && value.trim().length >= min && value.length <= max;
const shown = (value: unknown): string => JSON.stringify(value) ?? 'nothing';

/** The slots with a path each: the required ones as given, cursor and selection the foreground's, a bright one its base slot's. Undefined, with findings, when the option is wrong. */
function parseAnsi(raw: unknown, brand: BrandRead, findings: Finding[]): Record<Slot, string> | undefined {
  if (!isObject(raw)) {
    findings.push(invalid('ansi must be an object of slot names to color token paths'));
    return undefined;
  }
  const before = findings.length;
  for (const key of Object.keys(raw)) if (!(SLOTS as readonly string[]).includes(key)) findings.push(invalid(`ansi has no slot "${key}"; the slots are ${SLOTS.join(', ')}`));
  const missing = REQUIRED.filter((slot) => raw[slot] === undefined);
  if (missing.length) findings.push(invalid(`ansi must name ${missing.join(', ')}`));
  for (const slot of SLOTS) {
    const path = raw[slot];
    if (path === undefined) continue;
    if (typeof path !== 'string' || !brand.colors.has(path)) findings.push(invalid(`ansi.${slot} is ${shown(path)}, which is not a color token of the brand`));
  }
  if (findings.length > before) return undefined;
  const given = raw as Partial<Record<Slot, string>>;
  const filled = {} as Record<Slot, string>;
  for (const [at, slot] of SLOTS.entries()) {
    const base = at >= BASE.length && at < BASE.length + BRIGHT.length ? BASE[at - BASE.length]! : undefined;
    filled[slot] = given[slot] ?? (base ? given[base] : given.foreground)!;
  }
  return filled;
}

function parseBanner(raw: unknown, findings: Finding[]): Banner | undefined {
  if (!isObject(raw)) {
    findings.push(invalid('banner must be an object with a tagline'));
    return undefined;
  }
  const before = findings.length;
  for (const key of Object.keys(raw)) if (!['tagline', 'width', 'height'].includes(key)) findings.push(invalid(`banner has no "${key}"; it takes tagline, width and height`));
  if (!between(raw.tagline, 1, 120)) findings.push(invalid('banner.tagline must be text of 1 to 120 characters'));
  for (const key of ['width', 'height'] as const) {
    const size = raw[key];
    if (size !== undefined && (typeof size !== 'number' || !Number.isInteger(size) || size < 16 || size > 4096))
      findings.push(invalid(`banner.${key} must be a whole number of pixels from 16 to 4096`));
  }
  if (findings.length > before) return undefined;
  return { tagline: raw.tagline as string, width: (raw.width as number | undefined) ?? BANNER_SIZE.width, height: (raw.height as number | undefined) ?? BANNER_SIZE.height };
}

function parseBadges(raw: unknown, brand: BrandRead, findings: Finding[]): Badge[] | undefined {
  if (!Array.isArray(raw) || raw.length > MAX_BADGES) {
    findings.push(invalid(`badges must be a list of at most ${MAX_BADGES} badges`));
    return undefined;
  }
  const before = findings.length;
  const ids = new Set<string>();
  for (const [at, item] of raw.entries()) {
    const where = `badges[${at}]`;
    if (!isObject(item)) {
      findings.push(invalid(`${where} must be an object with id, label and message`));
      continue;
    }
    for (const key of Object.keys(item))
      if (!['id', 'label', 'message', 'color'].includes(key)) findings.push(invalid(`${where} has no "${key}"; a badge takes id, label, message and color`));
    if (typeof item.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(item.id)) findings.push(invalid(`${where}.id must be 1 to 40 of a-z, 0-9 and "-"`));
    else if (ids.has(item.id)) findings.push(invalid(`${where}.id ${shown(item.id)} is used by another badge`));
    else ids.add(item.id);
    if (!between(item.label, 1, 40)) findings.push(invalid(`${where}.label must be text of 1 to 40 characters`));
    if (!between(item.message, 1, 40)) findings.push(invalid(`${where}.message must be text of 1 to 40 characters`));
    if (item.color !== undefined && (typeof item.color !== 'string' || !brand.colors.has(item.color)))
      findings.push(invalid(`${where}.color is ${shown(item.color)}, which is not a color token of the brand`));
  }
  if (findings.length > before) return undefined;
  return (raw as Record<string, string>[]).map((item) => ({ id: item.id!, label: item.label!, message: item.message!, ...(item.color !== undefined && { color: item.color }) }));
}

/**
 * The options as the plugin uses them, and an `option-invalid` finding for each thing wrong. Nothing here throws: the options are the
 * person's, not the request's. A wrong option is left at its default (or unset) and the rest is written. Token paths are checked
 * against the brand's color tokens. `rejected` names the options of ansi, banner and badges that were given but wrong, so the plugin
 * does not also say they are unset.
 */
export function parseOptions(raw: unknown, brand: BrandRead): { options: Options; findings: Finding[]; rejected: Set<string> } {
  const findings: Finding[] = [];
  const rejected = new Set<string>();
  const options: Options = { outputs: [...OUTPUTS], name: slug(brand.title ?? 'brand'), minContrast: 4.5 };
  if (!isObject(raw)) return { options, findings: [invalid('options must be an object')], rejected: new Set(KEYS) };
  for (const key of Object.keys(raw)) if (!KEYS.includes(key)) findings.push(invalid(`unknown option "${key}"; the options are ${KEYS.join(', ')}`));

  if (raw.outputs !== undefined) {
    const outputs = raw.outputs;
    const wrong = Array.isArray(outputs) ? outputs.filter((output) => !OUTPUTS.includes(output as Output)) : [];
    if (!Array.isArray(outputs) || outputs.length === 0 || wrong.length > 0)
      findings.push(invalid(`outputs must be a non-empty list of ${OUTPUTS.join(', ')}${wrong.length > 0 ? `, not ${wrong.map(shown).join(', ')}` : ''}`));
    else options.outputs = OUTPUTS.filter((output) => outputs.includes(output));
  }
  if (raw.name !== undefined) {
    if (typeof raw.name !== 'string' || raw.name.length > 64 || slug(raw.name, '') !== raw.name || raw.name === '')
      findings.push(invalid('name must be 1 to 64 of a-z, 0-9, ".", "_" and "-", starting and ending with a letter or digit'));
    else options.name = raw.name;
  }
  if (raw.dark !== undefined) {
    const contexts = brand.contextNames;
    if (typeof raw.dark !== 'string') findings.push(invalid('dark must be the name of a context'));
    else if (!contexts.has(raw.dark))
      findings.push(invalid(`dark names ${shown(raw.dark)}, which the brand has no context for${contexts.size ? ` (it has ${[...contexts].sort().join(', ')})` : ''}`));
    else options.dark = raw.dark;
  }
  if (raw.minContrast !== undefined) {
    if (typeof raw.minContrast !== 'number' || !Number.isFinite(raw.minContrast) || raw.minContrast < 1 || raw.minContrast > 21)
      findings.push(invalid('minContrast must be a number from 1 to 21'));
    else options.minContrast = raw.minContrast;
  }
  if (raw.ansi !== undefined) {
    const ansi = parseAnsi(raw.ansi, brand, findings);
    if (ansi) options.ansi = ansi;
    else rejected.add('ansi');
  }
  if (raw.banner !== undefined) {
    const banner = parseBanner(raw.banner, findings);
    if (banner) options.banner = banner;
    else rejected.add('banner');
  }
  if (raw.badges !== undefined) {
    const badges = parseBadges(raw.badges, brand, findings);
    if (badges?.length) options.badges = badges;
    else if (!badges) rejected.add('badges');
  }
  return { options, findings, rejected };
}

/** The context the dark variants come from: the one the option names, else the one named `dark`; none when the brand has neither. */
export const darkContext = (options: Options, brand: BrandRead): string | undefined => options.dark ?? (brand.contextNames.has('dark') ? 'dark' : undefined);
