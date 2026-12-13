import { isObject, OptionError } from '../shared/plugin.js';
import { parseOptions, frameCount } from '../motion/options.js';

const presets = {
  eclipse: { angle: 54, depth: 0.085, glow: 0.95, sparks: 0.64, reflection: 0, sweep: 1 },
  studio: { angle: -32, depth: 0.055, glow: 0.45, sparks: 0, reflection: 0.42, sweep: 0.8 },
  minimal: { angle: 0, depth: 0, glow: 0, sparks: 0, reflection: 0, sweep: 0.25 },
};

export function settings(raw: unknown) {
  if (!isObject(raw)) throw new OptionError('Expected an options object');
  const { preset = 'eclipse', scale = 0.55, accent, background, angle, depth, glow, orbit, sparks, reflection, sweep, ...common } = raw;
  if (typeof preset !== 'string' || !Object.hasOwn(presets, preset)) throw new OptionError('Choose eclipse, studio or minimal');
  const defaults = presets[preset as keyof typeof presets];
  function number(key: string, value: unknown, min = 0, max = 1) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new OptionError(`${key} must be between ${min} and ${max}`);
    return value;
  }
  function color(key: string, value: unknown) {
    if (value === undefined) return undefined;
    if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new OptionError(`${key} needs #RRGGBB`);
    return value;
  }
  if ('videos' in common) throw new OptionError('Configure one render per build');
  const { videos, findings } = parseOptions({ ...common, videos: [{ template: 'logo-glint', name: preset }] });
  const video = videos[0];
  if (findings.length || !video) throw new OptionError(findings[0]?.message ?? 'Invalid video');
  const frames = frameCount(video);
  if (frames < 2 || frames > 150 || video.width * video.height > 1920 * 1080 || video.fps < 2)
    throw new OptionError('Use 2–150 frames, at least 2 fps and at most 2073600 pixels per frame');
  return {
    video,
    scale: number('scale', scale, 0.1, 0.8),
    background: color('background', background),
    accent: color('accent', accent),
    fx: {
      frames,
      width: video.width,
      height: video.height,
      angle: number('angle', angle === undefined ? defaults.angle : angle, -65, 65),
      depth: number('depth', depth === undefined ? defaults.depth : depth, 0, 0.12),
      glow: number('glow', glow === undefined ? defaults.glow : glow),
      orbit: number('orbit', orbit === undefined ? (preset === 'eclipse' ? 1 : 0) : orbit),
      sparks: number('sparks', sparks === undefined ? defaults.sparks : sparks),
      reflection: number('reflection', reflection === undefined ? defaults.reflection : reflection),
      sweep: number('sweep', sweep === undefined ? defaults.sweep : sweep),
    },
  };
}

export const captureTimeoutMs = 40000;

export function timeoutMessage(frames: number, width: number, height: number) {
  return `Godot did not finish ${frames} frames at ${width} x ${height} within ${captureTimeoutMs / 1000} seconds. Lower duration or fps to reduce the frame count, or lower width and height.`;
}
