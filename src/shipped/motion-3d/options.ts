import fs from 'node:fs';
import path from 'node:path';
import { isObject, OptionError } from '../shared/plugin.js';
import { parseOptions, frameCount, type Video } from '../motion/options.js';
import { planShot } from '../../../scripts/cinematic/prepare-core.mjs';
import { FINISHES } from '../../../scripts/cinematic/variations.mjs';
import { rigs } from '../../../scripts/cinematic/finishes.mjs';
import prism from '../../../scripts/cinematic/prism.json';
import monolith from '../../../scripts/cinematic/monolith.json';
import genesis from '../../../scripts/cinematic/genesis.json';

// Two renderers share these options. The flat presets (eclipse, studio, minimal) shade the rasterized logo in a 2D shader.
// A 3D look (prism, monolith, genesis, a finish, or a settings file saved by the Studio) extrudes the SVG and runs the
// Studio's own stage, so the plugin and the Studio ask Godot for the same frames from the same settings.

const presets = {
  eclipse: { angle: 54, depth: 0.085, glow: 0.95, sparks: 0.64, reflection: 0, sweep: 1 },
  studio: { angle: -32, depth: 0.055, glow: 0.45, sparks: 0, reflection: 0.42, sweep: 0.8 },
  minimal: { angle: 0, depth: 0, glow: 0, sparks: 0, reflection: 0, sweep: 0.25 },
};

/** A Studio preset without its two colors, so the brand's accent and surface are used unless the options give others. */
const brandColored = ({ accent: _accent, background: _background, ...rest }: Record<string, unknown>) => rest;
const stagePresets: Record<string, Record<string, unknown>> = { prism: brandColored(prism), monolith: brandColored(monolith), genesis: brandColored(genesis) };

export const PRESETS = [...Object.keys(presets), ...Object.keys(stagePresets)];
export const FINISH_NAMES = Object.keys(FINISHES);
export const SIZES: Record<string, [number, number]> = { '720p': [1280, 720], '1080p': [1920, 1080] };
/** The most pixels a frame may have: 1920 x 1080. */
export const MAX_PIXELS = 1920 * 1080;
/** A 3D look is the Studio's shot, which is four seconds long. */
export const STAGE_SECONDS = 4;

const FLAT_ONLY = ['scale', 'angle', 'depth', 'glow', 'orbit', 'sparks', 'reflection', 'sweep'];
const STAGE_ONLY = ['finish', 'lighting', 'polish', 'intensity', 'keepLogoColor'];
const MAX_SETTINGS_BYTES = 1_000_000;

export interface Fx {
  frames: number;
  width: number;
  height: number;
  angle: number;
  depth: number;
  glow: number;
  orbit: number;
  sparks: number;
  reflection: number;
  sweep: number;
}

export interface Plan {
  /** `flat` shades the rasterized logo; `stage` extrudes the SVG and runs the Studio's scene */
  engine: 'flat' | 'stage';
  video: Video;
  frames: number;
  scale: number;
  background?: string;
  accent?: string;
  /** The flat renderer's effect strengths. Absent for a 3D look */
  fx?: Fx;
  /** The Studio settings of a 3D look, without the colors the brand supplies. Absent for a flat preset */
  shot?: Record<string, unknown>;
  quality?: 'draft' | 'studio' | 'ultra';
  /** A 3D look drawn on nothing, so its WebM has an alpha channel. A flat preset's WebM always has one */
  transparent: boolean;
}

const list = (names: readonly string[]) => names.slice(0, -1).join(', ') + ' or ' + names.at(-1);

function number(key: string, value: unknown, min = 0, max = 1) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new OptionError(`${key} must be between ${min} and ${max}`);
  return value;
}

function color(key: string, value: unknown) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new OptionError(`${key} needs #RRGGBB`);
  return value;
}

/** The size a `resolution` names. 4K is refused by name, because it is the Studio's and over the plugin's pixel budget. */
function sizeOf(resolution: unknown, from = 'resolution'): [number, number] {
  if (typeof resolution === 'string' && Object.hasOwn(SIZES, resolution)) return SIZES[resolution]!;
  if (typeof resolution === 'string' && /^(4k|uhd|2160p)$/i.test(resolution))
    throw new OptionError(`${from} ${resolution} is 3840 x 2160, more than the 2073600 pixels a frame may have. Choose 720p or 1080p here, and render 4K in the Cinematic Studio`);
  throw new OptionError(`${from} must be 720p or 1080p`);
}

/** The settings a Studio save holds: an object given inline, or the absolute path of its settings.json. */
function readSettings(value: unknown): { content: Record<string, unknown>; folder?: string } {
  if (isObject(value)) return { content: value };
  if (typeof value !== 'string' || !value)
    throw new OptionError('settings must be the absolute path of a settings.json saved by the Cinematic Studio, or its content as an object');
  if (!path.isAbsolute(value) || path.extname(value).toLowerCase() !== '.json')
    throw new OptionError(`settings must be an absolute path that ends in .json, and it is ${JSON.stringify(value)}`);
  let text: string;
  try {
    const stat = fs.statSync(value);
    if (!stat.isFile() || stat.size > MAX_SETTINGS_BYTES) throw new Error('it is not a file of at most 1 MB');
    text = fs.readFileSync(value, 'utf-8');
  } catch (error) {
    const reason = (error as NodeJS.ErrnoException).code === 'ENOENT' ? 'there is no such file' : error instanceof Error ? error.message : String(error);
    throw new OptionError(`settings file ${value} cannot be read: ${reason}`);
  }
  let content: unknown;
  try {
    content = JSON.parse(text);
  } catch {
    throw new OptionError(`settings file ${value} is not JSON`);
  }
  if (!isObject(content)) throw new OptionError(`settings file ${value} must hold one JSON object`);
  return { content, folder: path.dirname(value) };
}

/** The Studio settings of a 3D look, checked as the Studio checks them, with what the plugin's own options take from them. */
function stageShot(raw: Record<string, unknown>, preset: unknown) {
  const { finish, lighting, polish, intensity, keepLogoColor, settings: file } = raw;
  let shot: Record<string, unknown> = {};
  let name = 'turntable';
  const carried: { theme?: unknown; fps?: unknown; resolution?: unknown; quality?: unknown } = {};
  if (file !== undefined) {
    const mixed = ['preset', ...STAGE_ONLY].find((key) => raw[key] !== undefined);
    if (mixed) throw new OptionError(`settings already holds the whole look, so ${mixed} cannot be set beside it. Remove ${mixed}, or change it in the Studio and save again`);
    const { content, folder } = readSettings(file);
    const { theme, fps, resolution, quality, ...rest } = content;
    Object.assign(carried, { theme, fps, resolution, quality });
    shot = rest;
    if (isObject(rest.studio) && typeof rest.studio.hdr === 'string' && rest.studio.hdr !== '') {
      const hdr = rest.studio.hdr;
      if (hdr.startsWith('./') && folder) shot.studio = { ...rest.studio, hdr: path.resolve(folder, hdr) };
      else if (!path.isAbsolute(hdr)) throw new OptionError('settings.studio.hdr must be an absolute path, or start with ./ in a settings file');
    }
    name = 'shot';
  } else {
    if (preset !== undefined) {
      if (typeof preset !== 'string' || !Object.hasOwn(stagePresets, preset))
        throw new OptionError(
          `${STAGE_ONLY.find((key) => raw[key] !== undefined)} needs a 3D look: set preset to ${list(Object.keys(stagePresets))}, or leave preset out. ${list(Object.keys(presets))} are drawn flat`,
        );
      shot = { ...stagePresets[preset] };
      name = preset;
    }
    if (finish !== undefined) {
      if (typeof finish !== 'string' || !Object.hasOwn(FINISHES, finish)) throw new OptionError(`finish must be ${list(FINISH_NAMES)}`);
      const { label: _label, ...recipe } = FINISHES[finish]!;
      shot = { ...shot, ...recipe };
      if (preset === undefined) name = finish;
    }
    if (lighting !== undefined) {
      if (typeof lighting !== 'string' || !rigs.includes(lighting)) throw new OptionError(`lighting must be ${list(rigs)}`);
      shot.lighting = lighting;
    }
    if (polish !== undefined) shot.polish = number('polish', polish);
    if (intensity !== undefined) shot.intensity = number('intensity', intensity, 0, 2);
    if (keepLogoColor !== undefined) {
      if (typeof keepLogoColor !== 'boolean') throw new OptionError('keepLogoColor must be true or false');
      // Only the brand finish draws the SVG's own colours, and the prism look lays an iridescent film over them: keeping them means no film.
      if (keepLogoColor && finish !== undefined && finish !== 'brand')
        throw new OptionError(`keepLogoColor keeps the colors of the SVG, and the ${String(finish)} finish sets its own. Remove one of them, or use finish brand`);
      if (keepLogoColor) shot.iridescence = 0;
    }
  }
  return { shot, name, carried };
}

/** Whether the 3D look is drawn on nothing. Only a WebM can hold that, and a flat preset's WebM is transparent already. */
function isTransparentLook(value: unknown, isStage: boolean, formats: readonly string[]): boolean {
  if (value === undefined) return false;
  if (typeof value !== 'boolean') throw new OptionError('transparent must be true or false');
  if (!isStage)
    throw new OptionError(
      `transparent belongs to the 3D looks (${list(Object.keys(stagePresets))}, a finish or settings). The WebM of ${list(Object.keys(presets))} is transparent already`,
    );
  if (value && !formats.includes('webm'))
    throw new OptionError('transparent needs webm in formats: only a WebM holds an alpha channel, and the MP4 stays opaque on the background color');
  return value;
}

export function settings(raw: unknown): Plan {
  if (!isObject(raw)) throw new OptionError('Expected an options object');
  const {
    preset,
    scale = 0.55,
    accent,
    background,
    angle,
    depth,
    glow,
    orbit,
    sparks,
    reflection,
    sweep,
    resolution,
    finish: _f,
    lighting: _l,
    polish: _p,
    intensity: _i,
    keepLogoColor: _k,
    settings: _s,
    quality: requestedQuality,
    transparent,
    ...common
  } = raw;
  if ('videos' in common) throw new OptionError('Configure one render per build');
  const isStage = raw.settings !== undefined || STAGE_ONLY.some((key) => raw[key] !== undefined) || (typeof preset === 'string' && Object.hasOwn(stagePresets, preset));
  if (preset !== undefined && (typeof preset !== 'string' || !(Object.hasOwn(presets, preset) || Object.hasOwn(stagePresets, preset))))
    throw new OptionError(`preset must be ${list(PRESETS)}`);

  let stage: ReturnType<typeof stageShot> | undefined;
  if (isStage) {
    const flat = FLAT_ONLY.find((key) => raw[key] !== undefined);
    if (flat) throw new OptionError(`${flat} belongs to the flat presets (${list(Object.keys(presets))}). A 3D look takes preset, finish, lighting, polish, intensity or settings`);
    stage = stageShot(raw, preset);
    if (common.theme === undefined && stage.carried.theme !== undefined) common.theme = stage.carried.theme;
    // A saved recipe is 60 fps by default, and 240 frames exceed the frame budget: the look is drawn at 30.
    if (common.fps === undefined) common.fps = 30;
  }
  const named =
    resolution !== undefined
      ? sizeOf(resolution)
      : common.width === undefined && common.height === undefined && stage?.carried.resolution !== undefined
        ? sizeOf(stage.carried.resolution, 'settings.resolution')
        : // A 3D look is 1280 x 720 unless a size is named: the particles of genesis at 1920 x 1080 took 49 to 63 seconds on the development Mac.
          stage && common.width === undefined && common.height === undefined
          ? SIZES['720p']
          : undefined;
  if (named) {
    common.width ??= named[0];
    common.height ??= named[1];
  }

  const flatName = (preset as string | undefined) ?? 'eclipse';
  const { videos, findings } = parseOptions({ ...common, videos: [{ template: 'logo-glint', name: stage?.name ?? flatName }] });
  const video = videos[0];
  if (findings.length || !video) throw new OptionError(findings[0]?.message ?? 'Invalid video');
  const frames = frameCount(video);
  if (video.width * video.height > MAX_PIXELS) throw new OptionError(`Use at most ${MAX_PIXELS} pixels per frame (1920 x 1080), and this is ${video.width} x ${video.height}`);
  const colors = { background: color('background', background), accent: color('accent', accent) };
  const isTransparent = isTransparentLook(transparent, Boolean(stage), video.formats);

  const quality = requestedQuality === undefined ? stage?.carried.quality : requestedQuality;
  if (quality !== undefined && !stage)
    throw new OptionError(`quality requires a 3D look: set preset to ${list(Object.keys(stagePresets))}, or set a finish. ${list(Object.keys(presets))} are drawn flat`);
  if (stage) {
    if (quality !== undefined && quality !== 'draft' && quality !== 'studio' && quality !== 'ultra')
      throw new OptionError(`${requestedQuality === undefined ? 'settings: ' : ''}quality must be draft, studio or ultra`);
    if (video.durationSeconds !== STAGE_SECONDS) throw new OptionError(`A 3D look is ${STAGE_SECONDS} seconds long. Remove duration, or set it to ${STAGE_SECONDS}`);
    if (video.fps !== 30) throw new OptionError('A 3D look runs at 30 fps here. Remove fps, or render 60 fps in the Cinematic Studio');
    try {
      planShot({ ...stage.shot, fps: video.fps });
    } catch (error) {
      throw new OptionError(`${raw.settings !== undefined ? 'settings: ' : ''}${error instanceof Error ? error.message : String(error)}`);
    }
    return { engine: 'stage', quality: quality ?? 'studio', video, frames, scale: 0, ...colors, shot: { ...stage.shot, fps: video.fps }, transparent: isTransparent };
  }

  if (frames < 2 || frames > 150 || video.fps < 2) throw new OptionError('Use 2–150 frames and at least 2 fps');
  const defaults = presets[flatName as keyof typeof presets];
  return {
    engine: 'flat',
    transparent: false,
    video,
    frames,
    scale: number('scale', scale, 0.1, 0.8),
    ...colors,
    fx: {
      frames,
      width: video.width,
      height: video.height,
      angle: number('angle', angle === undefined ? defaults.angle : angle, -65, 65),
      depth: number('depth', depth === undefined ? defaults.depth : depth, 0, 0.12),
      glow: number('glow', glow === undefined ? defaults.glow : glow),
      orbit: number('orbit', orbit === undefined ? (flatName === 'eclipse' ? 1 : 0) : orbit),
      sparks: number('sparks', sparks === undefined ? defaults.sparks : sparks),
      reflection: number('reflection', reflection === undefined ? defaults.reflection : reflection),
      sweep: number('sweep', sweep === undefined ? defaults.sweep : sweep),
    },
  };
}

/** Whether the SVG's ink reaches the screen. Only the brand material draws it, which is what a 3D look without a finish uses, so `logo-contrast` means nothing for a gold or chrome look. */
export function showsLogoColor(plan: Pick<Plan, 'engine' | 'shot'>): boolean {
  return plan.engine === 'flat' || (plan.shot?.material ?? 'brand') === 'brand';
}

/** Reserve a minute of the six-minute build call for setup and both encodes. */
export const captureTimeoutMs = 300_000;

export function timeoutMessage(frames: number, width: number, height: number, stage = false) {
  const advice = stage ? 'Lower quality or resolution.' : 'Lower duration or fps to reduce the frame count, or lower width and height.';
  return `Godot did not finish ${frames} frames at ${width} x ${height} within ${captureTimeoutMs / 1000} seconds. ${advice}`;
}
