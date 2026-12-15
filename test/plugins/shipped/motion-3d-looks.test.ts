import { afterAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { OptionError } from '../../../src/shipped/shared/plugin.js';
import { settings, showsLogoColor, FINISH_NAMES, PRESETS, timeoutMessage } from '../../../src/shipped/motion-3d/options.js';
import { isFrozen, sampleFrames } from '../../../src/shipped/motion-3d/frames.js';
import { LogoError, svgOf } from '../../../src/shipped/motion-3d/stage.js';
import { script } from '../../../src/shipped/motion-3d/scene.js';
import { planShot } from '../../../scripts/cinematic/prepare-core.mjs';
import { FINISHES } from '../../../scripts/cinematic/variations.mjs';

// The options that choose a look: the three flat presets as they were, the Studio's looks and finishes, a settings file the
// Studio saved, and a named resolution. No Godot here: these are the settings each renderer is handed, and the findings.

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-3d-looks-'));
afterAll(() => fs.rmSync(folder, { recursive: true, force: true }));
const preset = (name: string) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../../scripts/cinematic', `${name}.json`), 'utf-8')) as Record<string, unknown>;
const write = (name: string, content: unknown) => {
  const file = path.join(folder, name);
  fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return file;
};
const refusal = (options: unknown): string => {
  try {
    settings(options);
  } catch (error) {
    if (error instanceof OptionError) return error.message;
    throw error;
  }
  return 'accepted';
};

describe('motion-3d: the flat presets are what they were', () => {
  it.each([
    ['eclipse', { angle: 54, depth: 0.085, glow: 0.95, orbit: 1, sparks: 0.64, reflection: 0, sweep: 1 }],
    ['studio', { angle: -32, depth: 0.055, glow: 0.45, orbit: 0, sparks: 0, reflection: 0.42, sweep: 0.8 }],
    ['minimal', { angle: 0, depth: 0, glow: 0, orbit: 0, sparks: 0, reflection: 0, sweep: 0.25 }],
  ])('%s keeps its numbers, its size, its frame count and its file name', (name, fx) => {
    const plan = settings({ preset: name });
    expect(plan.engine).toBe('flat');
    expect(plan.fx).toEqual({ frames: 120, width: 1920, height: 1080, ...fx });
    expect(plan).toMatchObject({ scale: 0.55, frames: 120, video: { name, fps: 30, durationSeconds: 4, width: 1920, height: 1080, theme: 'dark', formats: ['mp4', 'webm'] } });
    expect(plan.shot).toBeUndefined();
  });
  it('is eclipse when no preset is named', () => {
    expect(settings({})).toEqual(settings({ preset: 'eclipse' }));
  });
  it('names all six presets when the preset is not one', () => {
    expect(PRESETS).toEqual(['eclipse', 'studio', 'minimal', 'prism', 'monolith', 'genesis']);
    expect(refusal({ preset: 'neon' })).toBe('preset must be eclipse, studio, minimal, prism, monolith or genesis');
    expect(refusal({ preset: 'toString' })).toMatch(/^preset must be/);
  });
  it('still holds a flat clip to 150 frames', () => {
    expect(refusal({ fps: 60, duration: 4 })).toMatch(/2–150 frames/);
  });
});

describe('motion-3d: the 3D looks of the Studio', () => {
  it.each(['prism', 'monolith', 'genesis'])('%s is the Studio preset file without its two colors', (name) => {
    const { accent, background, ...values } = preset(name);
    expect(accent).toMatch(/^#/);
    expect(background).toMatch(/^#/);
    const plan = settings({ preset: name });
    expect(plan.engine).toBe('stage');
    expect(plan.shot).toEqual({ ...values, fps: 30 });
    expect(plan).toMatchObject({ frames: 120, video: { name, fps: 30, durationSeconds: 4, width: 1280, height: 720 } });
    expect(plan.fx).toBeUndefined();
    expect([plan.accent, plan.background]).toEqual([undefined, undefined]);
  });
  it.each(FINISH_NAMES)('finish %s applies the recipe of the Studio card and names the file', (finish) => {
    const { label: _label, ...recipe } = FINISHES[finish]!;
    const plan = settings({ finish });
    expect(plan.engine).toBe('stage');
    expect(plan.shot).toEqual({ ...recipe, fps: 30 });
    expect(plan.shot!.material).toBe(finish);
    expect(plan.video.name).toBe(finish);
  });
  it('offers the ten finishes of the Studio', () => {
    expect(FINISH_NAMES).toEqual(['chrome', 'brushed', 'gold', 'glass', 'neon', 'brand', 'porcelain', 'obsidian', 'pearl', 'titanium']);
  });
  it('lays a finish over a 3D preset, and lighting, polish and intensity over the finish', () => {
    const plan = settings({ preset: 'monolith', finish: 'gold', lighting: 'split', polish: 0, intensity: 2, accent: '#44CFFF', background: '#061024' });
    expect(plan.video.name).toBe('monolith');
    expect(plan.shot).toMatchObject({ mist: 0.74, depth: 9, material: 'gold', lighting: 'split', polish: 0, intensity: 2, angle: FINISHES.gold!.angle });
    expect([plan.accent, plan.background]).toEqual(['#44CFFF', '#061024']);
    expect(settings({ lighting: 'halo' })).toMatchObject({ engine: 'stage', shot: { lighting: 'halo' }, video: { name: 'turntable' } });
  });
  it('keepLogoColor takes the iridescent film off prism so the SVG colors stay', () => {
    expect(settings({ preset: 'prism' }).shot).toMatchObject({ iridescence: 0.85 });
    expect(settings({ preset: 'prism', keepLogoColor: true }).shot).toMatchObject({ iridescence: 0 });
    expect(settings({ preset: 'prism', finish: 'brand', keepLogoColor: true }).shot).toMatchObject({ iridescence: 0 });
    expect(settings({ preset: 'prism', keepLogoColor: false }).shot).toMatchObject({ iridescence: 0.85 });
  });
  it('keepLogoColor is refused where it cannot mean anything', () => {
    expect(refusal({ preset: 'prism', keepLogoColor: 'yes' })).toBe('keepLogoColor must be true or false');
    expect(refusal({ preset: 'prism', finish: 'gold', keepLogoColor: true })).toMatch(/gold finish sets its own/);
    expect(refusal({ preset: 'eclipse', keepLogoColor: true })).toMatch(/needs a 3D look/);
  });
  it('accepts keepLogoColor on monolith and genesis, where there is no film to take off', () => {
    expect(refusal({ preset: 'monolith', keepLogoColor: true })).toBe('accepted');
    expect(refusal({ preset: 'genesis', keepLogoColor: true })).toBe('accepted');
  });
  it('runs at 30 fps for four seconds', () => {
    expect(settings({ preset: 'prism', fps: 30 })).toMatchObject({ frames: 120, shot: { fps: 30 }, video: { fps: 30 } });
    for (const fps of [24, 60]) expect(refusal({ preset: 'prism', fps })).toBe('A 3D look runs at 30 fps here. Remove fps, or render 60 fps in the Cinematic Studio');
    expect(refusal({ preset: 'prism', duration: 3 })).toBe('A 3D look is 4 seconds long. Remove duration, or set it to 4');
  });
  it.each([
    [{ finish: 'mirror' }, 'finish must be chrome, brushed, gold, glass, neon, brand, porcelain, obsidian, pearl or titanium'],
    [{ finish: 'constructor' }, 'finish must be chrome, brushed, gold, glass, neon, brand, porcelain, obsidian, pearl or titanium'],
    [{ finish: 7 }, 'finish must be chrome, brushed, gold, glass, neon, brand, porcelain, obsidian, pearl or titanium'],
    [{ preset: 'prism', lighting: 'disco' }, 'lighting must be classic, softbox, split or halo'],
    [{ finish: 'chrome', polish: 1.5 }, 'polish must be between 0 and 1'],
    [{ finish: 'chrome', intensity: -1 }, 'intensity must be between 0 and 2'],
    [{ preset: 'studio', finish: 'chrome' }, 'finish needs a 3D look: set preset to prism, monolith or genesis, or leave preset out. eclipse, studio or minimal are drawn flat'],
    [{ preset: 'prsim', finish: 'gold' }, 'preset must be eclipse, studio, minimal, prism, monolith or genesis'],
    [{ preset: 'eclipse', transparent: true }, 'transparent belongs to the 3D looks (prism, monolith or genesis, a finish or settings). The WebM of eclipse, studio or minimal is transparent already'],
    [{ preset: 'prism', accent: '#fff' }, 'accent needs #RRGGBB'],
    [{ preset: 'prism', polish: NaN }, 'polish must be between 0 and 1'],
    [{ preset: 'prism', polish: Infinity }, 'polish must be between 0 and 1'],
    [{ preset: 'prism', resolution: 720 }, 'resolution must be 720p or 1080p'],
    [{ preset: 'prism', glow: 0.5 }, 'glow belongs to the flat presets (eclipse, studio or minimal). A 3D look takes preset, finish, lighting, polish, intensity or settings'],
    [{ finish: 'neon', scale: 0.4 }, 'scale belongs to the flat presets (eclipse, studio or minimal). A 3D look takes preset, finish, lighting, polish, intensity or settings'],
  ])('refuses %j', (options, message) => {
    expect(refusal(options)).toBe(message);
  });
});

describe('motion-3d: the logo-contrast finding', () => {
  it.each([
    [{ preset: 'prism' }, true],
    [{ preset: 'genesis' }, true],
    [{ finish: 'brand' }, true],
    [{ preset: 'eclipse' }, true],
    [{ finish: 'gold' }, false],
    [{ preset: 'monolith', finish: 'chrome' }, false],
  ])('%j keeps it: %s', (options, isKept) => {
    expect(showsLogoColor(settings(options))).toBe(isKept);
  });
});

describe('motion-3d: resolution', () => {
  it.each([
    ['720p', 1280, 720],
    ['1080p', 1920, 1080],
  ])('%s sets the size for a flat preset and for a 3D look', (resolution, width, height) => {
    expect(settings({ resolution }).video).toMatchObject({ width, height });
    expect(settings({ resolution }).fx).toMatchObject({ width, height });
    expect(settings({ preset: 'prism', resolution }).video).toMatchObject({ width, height });
  });
  it('lets an explicit width or height win', () => {
    expect(settings({ resolution: '1080p', width: 640, height: 360 }).video).toMatchObject({ width: 640, height: 360 });
    expect(settings({ resolution: '720p', height: 1280, width: 720 }).video).toMatchObject({ width: 720, height: 1280 });
    expect(settings({ resolution: '720p', width: 640 }).video).toMatchObject({ width: 640, height: 720 });
  });
  it.each(['4k', '4K', 'uhd', '2160p'])('refuses %s by name, with the pixel budget and where 4K is rendered', (resolution) => {
    const message = refusal({ resolution });
    expect(message).toContain('3840 x 2160');
    expect(message).toContain('2073600 pixels');
    expect(message).toContain('Choose 720p or 1080p here');
    expect(message).toContain('Cinematic Studio');
  });
  it.each(['1440p', '', 1080, null])('refuses %j', (resolution) => {
    expect(refusal({ resolution })).toBe('resolution must be 720p or 1080p');
  });
  it('still refuses a width and height over 1920 x 1080', () => {
    expect(refusal({ width: 3840, height: 2160 })).toBe('Use at most 2073600 pixels per frame (1920 x 1080), and this is 3840 x 2160');
    expect(refusal({ preset: 'prism', width: 3840, height: 2160 })).toMatch(/at most 2073600 pixels/);
  });
});

describe('motion-3d: a transparent 3D look', () => {
  it('is opaque unless asked', () => {
    expect(settings({ preset: 'prism' }).transparent).toBe(false);
    expect(settings({ preset: 'prism', transparent: false }).transparent).toBe(false);
    expect(settings({}).transparent).toBe(false);
  });
  it.each([
    [{ preset: 'prism' }],
    [{ preset: 'genesis', formats: ['webm'] }],
    [{ finish: 'gold', formats: ['mp4', 'webm'] }],
    [{ settings: { depth: 6 } }],
  ])('is accepted for a 3D look with a WebM: %j', (options) => {
    expect(settings({ ...options, transparent: true }).transparent).toBe(true);
  });
  it('is not part of the Studio settings the stage is handed', () => {
    expect(settings({ preset: 'prism', transparent: true }).shot).toEqual(settings({ preset: 'prism' }).shot);
  });
  it('is refused without a WebM, because the MP4 has no alpha channel', () => {
    expect(refusal({ preset: 'prism', formats: ['mp4'], transparent: true })).toBe(
      'transparent needs webm in formats: only a WebM holds an alpha channel, and the MP4 stays opaque on the background color',
    );
    expect(settings({ preset: 'prism', formats: ['mp4'], transparent: false }).transparent).toBe(false);
  });
  it.each([true, false])('is refused beside a flat preset (%s), whose WebM is transparent already', (value) => {
    for (const options of [{}, { preset: 'studio' }, { preset: 'minimal', formats: ['webm'] }])
      expect(refusal({ ...options, transparent: value })).toBe(
        'transparent belongs to the 3D looks (prism, monolith or genesis, a finish or settings). The WebM of eclipse, studio or minimal is transparent already',
      );
  });
  it.each(['yes', 1, null, 'true'])('refuses %j', (value) => {
    expect(refusal({ preset: 'prism', transparent: value })).toBe('transparent must be true or false');
  });
});

describe('motion-3d: a settings file saved by the Studio', () => {
  // What `Save settings` writes after the Genesis look was tuned: the recipe, with its rate and size
  const saved = { ...preset('genesis'), fps: 60, resolution: '720p', material: 'neon', lighting: 'halo', polish: 0.4, intensity: 1.2, mist: 0.2, iridescence: 0, studio: { enabled: true, floor: true } };

  it('hands the Studio stage the settings the Studio itself would use', () => {
    const plan = settings({ settings: write('settings.json', saved) });
    expect(plan.engine).toBe('stage');
    expect(plan.video).toMatchObject({ name: 'shot', fps: 30, width: 1280, height: 720 });
    expect(plan.frames).toBe(120);
    const { resolution: _resolution, ...shot } = saved;
    expect(plan.shot).toEqual({ ...shot, fps: 30 });
    // The check the Studio's own CLI runs gives the same stage, finish and mesh settings for the file and for the plan
    const { resolution: _named, ...studio } = planShot({ ...saved, fps: 30 });
    const { resolution: _default, ...plugin } = planShot(plan.shot);
    expect(plugin).toEqual(studio);
  });
  it('takes the same content inline', () => {
    expect(settings({ settings: saved })).toEqual(settings({ settings: write('inline.json', saved) }));
  });
  it('lets the options name another rate, size, theme and colors', () => {
    const plan = settings({ settings: write('override.json', { ...saved, theme: 'light' }), fps: 30, resolution: '1080p', accent: '#00ff00' });
    expect(plan.video).toMatchObject({ fps: 30, width: 1920, height: 1080, theme: 'light' });
    expect(plan.shot).toMatchObject({ fps: 30, accent: '#ff702b' });
    expect(plan.shot).not.toHaveProperty('theme');
    expect(plan.accent).toBe('#00ff00');
    expect(settings({ settings: { ...saved, theme: 'light' }, theme: 'dark' }).video.theme).toBe('dark');
    expect(settings({ settings: { ...saved, resolution: '1080p' }, width: 640, height: 360 }).video).toMatchObject({ width: 640, height: 360 });
  });
  it('is 30 fps at 1280 x 720 when the file names neither', () => {
    expect(settings({ settings: preset('prism') }).video).toMatchObject({ fps: 30, width: 1280, height: 720 });
    expect(settings({ finish: 'gold', width: 640 }).video).toMatchObject({ width: 640, height: 1080 });
  });
  it('resolves a panorama beside the file', () => {
    fs.writeFileSync(path.join(folder, 'studio.hdr'), 'panorama');
    const plan = settings({ settings: write('hdr.json', { studio: { enabled: true, hdr: './studio.hdr' } }) });
    expect(plan.shot!.studio).toEqual({ enabled: true, hdr: path.join(folder, 'studio.hdr') });
    expect(refusal({ settings: { studio: { hdr: './studio.hdr' } } })).toBe('settings.studio.hdr must be an absolute path, or start with ./ in a settings file');
  });
  it.each([
    ['a file that is not there', () => path.join(folder, 'absent.json'), /^settings file .*absent\.json cannot be read: there is no such file$/],
    ['a relative path', () => 'looks/settings.json', /^settings must be an absolute path that ends in \.json, and it is "looks\/settings\.json"$/],
    ['a file that is not .json', () => write('settings.txt', saved), /absolute path that ends in \.json/],
    ['a folder', () => fs.mkdtempSync(path.join(folder, 'dir-')) + '.json', /cannot be read/],
    ['text that is not JSON', () => write('broken.json', '{ "mist": '), /^settings file .*broken\.json is not JSON$/],
    ['a list', () => write('list.json', [saved]), /must hold one JSON object$/],
    ['a number', () => 7, /^settings must be the absolute path of a settings\.json saved by the Cinematic Studio, or its content as an object$/],
    ['a key the Studio does not know', () => write('unknown.json', { ...saved, sparkle: 1 }), /^settings: Unknown option sparkle$/],
    ['a value out of range', () => write('range.json', { ...saved, mist: 2 }), /^settings: Invalid mist$/],
    ['a finish the Studio does not have', () => ({ material: 'mirror' }), /^settings: material must be one of brand, chrome, brushed, gold, glass, neon, porcelain, obsidian, pearl, titanium$/],
    ['a bevel the depth cannot hold', () => ({ depth: 1, bevel: 0.6 }), /^settings: Depth must exceed twice the bevel/],
    ['a 4K recipe with no size in the options', () => ({ ...saved, resolution: 'uhd' }), /^settings\.resolution uhd is 3840 x 2160, more than the 2073600 pixels/],
    ['a file over 1 MB', () => write('big.json', JSON.stringify({ pad: 'x'.repeat(1_000_001) })), /cannot be read: it is not a file of at most 1 MB/],
  ])('refuses %s', (_title, value, message) => {
    expect(refusal({ settings: value() })).toMatch(message);
  });
  it('renders a 4K recipe at a size the options name', () => {
    expect(settings({ settings: { ...saved, resolution: 'uhd' }, resolution: '1080p' }).video).toMatchObject({ width: 1920, height: 1080 });
  });
  it.each(['preset', 'finish', 'lighting', 'polish', 'intensity'])('refuses %s beside it, because the file holds the whole look', (key) => {
    const value = { preset: 'prism', finish: 'gold', lighting: 'halo', polish: 0.5, intensity: 1 }[key];
    expect(refusal({ settings: saved, [key]: value })).toBe(`settings already holds the whole look, so ${key} cannot be set beside it. Remove ${key}, or change it in the Studio and save again`);
  });
});

describe('motion-3d: the frames Godot wrote', () => {
  it('samples six frames from the first to the last', () => {
    expect(sampleFrames(120)).toEqual([0, 24, 48, 71, 95, 119]);
    expect(sampleFrames(2)).toEqual([0, 0, 0, 1, 1, 1]);
  });
  it('calls a clip frozen only when every sample is the same bytes', () => {
    const [a, b] = [Buffer.from('empty frame'), Buffer.from('logo')];
    expect(isFrozen([a, Buffer.from('empty frame'), a, a, a, a])).toBe(true);
    expect(isFrozen([a, a, a, a, a, b])).toBe(false);
    expect(isFrozen([a, b, b, b, b, b])).toBe(false);
    expect(isFrozen([a])).toBe(false);
  });
  it('does not minimise the window from the script, which froze the clip', () => {
    expect(script).not.toMatch(/window_set_mode|WINDOW_MODE_MINIMIZED/);
  });
  it('names the time limit in the message', () => {
    expect(timeoutMessage(120, 1920, 1080)).toContain('within 300 seconds');
  });
});

describe('motion-3d: the logo of a 3D look', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><path fill="#fff" d="M0 0H4V4H0Z"/><title>Acme ünïcode</title></svg>';
  it('reads the SVG of a data address, base64 or percent-encoded', () => {
    expect(svgOf(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`)).toBe(svg);
    expect(svgOf(`data:image/svg+xml;charset=utf-8;base64,${Buffer.from(svg).toString('base64')}`)).toBe(svg);
    expect(svgOf(`data:image/svg+xml,${encodeURIComponent(svg)}`)).toBe(svg);
    expect(svgOf(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)).toBe(svg);
  });
  it('says a raster logo cannot be extruded', () => {
    expect(() => svgOf('data:image/png;base64,iVBORw0KGgo=')).toThrow(LogoError);
    expect(() => svgOf('data:image/png;base64,iVBORw0KGgo=')).toThrow(/needs an SVG logo/);
  });
});

describe('3D export quality', () => {
  it('defaults to studio and keeps quality separate from a saved shot', () => {
    expect(settings({ preset: 'prism' }).quality).toBe('studio');
    const plan = settings({ settings: preset('prism'), quality: 'ultra' });
    expect(plan.quality).toBe('ultra');
    expect(plan.shot).not.toHaveProperty('quality');
    expect(timeoutMessage(120, 1280, 720, true)).toContain('Lower quality or resolution');
  });
  it('uses Studio quality unless the plugin overrides it', () => {
    const shot = { ...preset('prism'), quality: 'ultra' };
    expect(settings({ settings: shot }).quality).toBe('ultra');
    expect(settings({ settings: shot, quality: 'draft' }).quality).toBe('draft');
    expect(() => settings({ settings: { ...shot, quality: null } })).toThrow(/^settings: quality must be/);
  });
  it.each(['draft', 'studio', 'ultra'])('keeps output dimensions and timing for %s', (quality) => {
    const plan = settings({ preset: 'prism', quality, resolution: '1080p' });
    expect(plan).toMatchObject({ quality, frames: 120, video: { width: 1920, height: 1080 } });
    expect(() => settings({ preset: 'studio', quality })).toThrow(/quality requires a 3D look/);
  });
  it.each(['high', null, 0, false])('rejects invalid quality %j', (quality) => {
    expect(() => settings({ preset: 'prism', quality })).toThrow(/^quality must be/);
  });
});
