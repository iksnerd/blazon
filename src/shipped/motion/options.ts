import { NAME } from './request.js';
import { findingFor, isObject, type Finding } from '../shared/plugin.js';

export const TEMPLATES = ['logo-sting', 'title-card', 'lower-third', 'social-video', 'logo-glint'] as const;
export type Template = (typeof TEMPLATES)[number];
export const THEMES = ['light', 'dark'] as const;
export const FORMATS = ['mp4', 'webm'] as const;
export type Format = (typeof FORMATS)[number];

/** One video as it is drawn: every option resolved, from the entry, then the options as a whole, then the template's own default. */
export interface Video {
  template: Template;
  /** The file's name without its extension */
  name: string;
  /** The name line of a lower third, the headline of a title card or social video; absent: the brand's title. Not for a logo sting */
  title?: string;
  /** The role line of a lower third, the line under a headline; absent: the brand's description. Not for a logo sting */
  subtitle?: string;
  theme: (typeof THEMES)[number];
  /** Pixels; even, because the video is yuv420p */
  width: number;
  height: number;
  fps: number;
  durationSeconds: number;
  formats: Format[];
}

/** What a template is when the options leave it out. A lower third is an overlay, so its video is transparent, which is a WebM. A social video is a square feed post. */
const TEMPLATE_DEFAULTS: Record<Template, Pick<Video, 'durationSeconds' | 'formats'> & Partial<Pick<Video, 'width' | 'height'>>> = {
  'logo-sting': { durationSeconds: 3.5, formats: [...FORMATS] },
  'logo-glint': { durationSeconds: 4, formats: [...FORMATS] },
  'title-card': { durationSeconds: 4, formats: [...FORMATS] },
  'lower-third': { durationSeconds: 5, formats: ['webm'] },
  'social-video': { durationSeconds: 6, formats: ['mp4'], width: 1080, height: 1080 },
};

/** The longest title and subtitle a person may give. Longer text is a finding, never cut. */
export const MAX_TITLE_CHARS = 100;
export const MAX_SUBTITLE_CHARS = 160;
const SIZE = { min: 64, max: 3840 };
const FPS = { min: 1, max: 60 };
const DURATION = { min: 1, max: 30 };
const NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

const VIDEO_KEYS = ['template', 'name', 'title', 'subtitle', 'theme', 'width', 'height', 'fps', 'duration', 'formats'];
const SHARED_KEYS = ['theme', 'width', 'height', 'fps', 'duration', 'formats'];
const KEYS = [...SHARED_KEYS, 'videos'];

export const finding = findingFor(NAME);
const invalid = (path: string, message: string): Finding => finding('option-invalid', 'error', path, message);

const isEvenSize = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= SIZE.min && (value as number) <= SIZE.max && (value as number) % 2 === 0;

type Shared = Partial<Pick<Video, 'theme' | 'width' | 'height' | 'fps' | 'durationSeconds' | 'formats'>>;

/** The options every entry may carry, checked. `at` names where they are, for the finding. */
function readShared(raw: Record<string, unknown>, at: string, findings: Finding[]): Shared {
  const shared: Shared = {};
  const wrong = (message: string) => findings.push(invalid(at, message));
  if (raw.theme !== undefined) {
    if (raw.theme !== 'light' && raw.theme !== 'dark') wrong('theme must be "light" or "dark"');
    else shared.theme = raw.theme;
  }
  for (const key of ['width', 'height'] as const) {
    if (raw[key] === undefined) continue;
    if (!isEvenSize(raw[key])) wrong(`${key} must be an even whole number of pixels from ${SIZE.min} to ${SIZE.max}`);
    else shared[key] = raw[key];
  }
  if (raw.fps !== undefined) {
    if (!Number.isInteger(raw.fps) || (raw.fps as number) < FPS.min || (raw.fps as number) > FPS.max) wrong(`fps must be a whole number from ${FPS.min} to ${FPS.max}`);
    else shared.fps = raw.fps as number;
  }
  if (raw.duration !== undefined) {
    if (typeof raw.duration !== 'number' || !(raw.duration >= DURATION.min && raw.duration <= DURATION.max))
      wrong(`duration must be a number of seconds from ${DURATION.min} to ${DURATION.max}`);
    else shared.durationSeconds = raw.duration;
  }
  if (raw.formats !== undefined) {
    const formats = raw.formats;
    if (!Array.isArray(formats) || formats.length === 0 || formats.some((format) => !FORMATS.includes(format as Format)))
      wrong(`formats must be a non-empty list of ${FORMATS.join(' and ')}`);
    else shared.formats = FORMATS.filter((format) => formats.includes(format));
  }
  return shared;
}

const unknownKeys = (raw: Record<string, unknown>, known: string[], at: string, findings: Finding[]) => {
  for (const key of Object.keys(raw)) if (!known.includes(key)) findings.push(invalid(at, `unknown option "${key}"; the options are ${known.join(', ')}`));
};

/**
 * The videos the options ask for, and an `option-invalid` finding for each thing wrong. With any finding nothing is drawn: a video made from
 * half the options would not be the one that was asked for. Without `videos` there is one logo sting. Nothing here throws: the options are
 * the person's.
 */
export function parseOptions(raw: unknown): { videos: Video[]; findings: Finding[] } {
  if (!isObject(raw)) return { videos: [], findings: [invalid('options', 'options must be an object')] };
  const findings: Finding[] = [];
  unknownKeys(raw, KEYS, 'options', findings);
  const shared = readShared(raw, 'options', findings);

  let entries: unknown[] = [{ template: 'logo-sting' }];
  if (raw.videos !== undefined) {
    if (!Array.isArray(raw.videos) || raw.videos.length === 0) findings.push(invalid('options.videos', 'videos must be a non-empty list of { template, ... } entries'));
    else entries = raw.videos;
  }

  const videos: Video[] = [];
  const named = new Set<string>();
  entries.forEach((entry, index) => {
    const at = `options.videos[${index}]`;
    if (!isObject(entry)) return void findings.push(invalid(at, 'a video must be an object with a template'));
    unknownKeys(entry, VIDEO_KEYS, at, findings);
    const template = TEMPLATES.find((candidate) => candidate === entry.template);
    if (!template) return void findings.push(invalid(at, `template must be one of ${TEMPLATES.join(', ')}`));
    const own = readShared(entry, at, findings);
    let name = template as string;
    if (entry.name !== undefined) {
      if (typeof entry.name !== 'string' || !NAME_PATTERN.test(entry.name))
        findings.push(invalid(at, 'name must be letters, digits, "-" or "_" (at most 64), because it names the file'));
      else name = entry.name;
    }
    if (named.has(name)) findings.push(invalid(at, `two videos are named "${name}"; give each its own name`));
    named.add(name);
    const text = (key: 'title' | 'subtitle', max: number): string | undefined => {
      const value = entry[key];
      if (value === undefined) return undefined;
      if (isLogoOnly(template)) findings.push(invalid(at, `${key} is not an option of ${template}, which has no text`));
      else if (typeof value !== 'string' || value.trim() === '') findings.push(invalid(at, `${key} must be a non-empty string`));
      else if (value.length > max) findings.push(finding('text-too-long', 'error', at, `${key} is ${value.length} characters; at most ${max}. Shorten it`));
      else return value.trim();
      return undefined;
    };
    const [title, subtitle] = [text('title', MAX_TITLE_CHARS), text('subtitle', MAX_SUBTITLE_CHARS)];
    videos.push({
      template,
      name,
      ...(title !== undefined && { title }),
      ...(subtitle !== undefined && { subtitle }),
      theme: own.theme ?? shared.theme ?? 'dark',
      width: own.width ?? shared.width ?? TEMPLATE_DEFAULTS[template].width ?? 1920,
      height: own.height ?? shared.height ?? TEMPLATE_DEFAULTS[template].height ?? 1080,
      fps: own.fps ?? shared.fps ?? 30,
      durationSeconds: own.durationSeconds ?? shared.durationSeconds ?? TEMPLATE_DEFAULTS[template].durationSeconds,
      formats: own.formats ?? shared.formats ?? TEMPLATE_DEFAULTS[template].formats,
    });
  });
  return { videos, findings };
}

export const frameCount = (video: Pick<Video, 'durationSeconds' | 'fps'>): number => Math.round(video.durationSeconds * video.fps);

export function isLogoOnly(template: Video['template']): boolean {
  return template === 'logo-sting' || template === 'logo-glint';
}
