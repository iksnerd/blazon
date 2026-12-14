import { generateVariations, VARIATION_LABELS } from './variations.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { Box3, Vector3 } from 'three';
import { finishOptions, materials, rigs } from './finishes.mjs';
import { points } from './points.mjs';
import { checkMesh } from './mesh-core.mjs';

// Everything a shot needs but the artwork file and the DOM: prepare.mjs adds those for the Studio and its CLI, and the
// shipped plugin (src/shipped/motion-3d/stage.ts) adds its own, so one file decides what a setting means for both.

/** The pixel size of each resolution a shot can name. */
export const RESOLUTIONS = { '720p': [1280, 720], '1080p': [1920, 1080], uhd: [3840, 2160] };

/**
 * The settings of a shot, checked: every key known, every value in its range, the mesh buildable. Throws with the reason.
 * It reads no artwork, so a caller can refuse bad settings before it starts a browser or Godot.
 */
export function planShot(all) {
  if (!all || typeof all !== 'object' || Array.isArray(all)) throw new Error('Expected a settings object');
  const { studio = {}, fps = 60, resolution = '720p', quality = 'studio', ...config } = all;
  validateStudio(studio);
  if (!['draft', 'studio', 'ultra'].includes(quality)) throw new Error('Expected quality draft, studio or ultra');
  if (!Object.hasOwn(RESOLUTIONS, resolution)) throw new Error('Expected resolution 720p, 1080p or uhd');
  if (![30, 60].includes(fps)) throw new Error('Expected fps 30 or 60');
  const limits = {
    lightYaw: [-90, 90],
    lightPitch: [-60, 60],
    softboxWidth: [0.25, 4],
    iridescence: [0, 1],
    mist: [0, 1],
    particles: [0, 100000],
    seed: [0, 2147483647],
    angle: [-80, 80],
    dolly: [0, 2],
    keyEnergy: [0, 8],
    rimEnergy: [0, 8],
  };
  const stage = {
    lightYaw: 0,
    lightPitch: 0,
    softboxWidth: 1,
    iridescence: 0,
    mist: 0,
    particles: 0,
    seed: 42,
    angle: -70,
    dolly: 0,
    keyEnergy: 1.65,
    rimEnergy: 3.2,
    accent: '#ff9753',
    background: '#10141e',
  };
  const finish = finishOptions(config);
  for (const [key, value] of Object.entries(config)) {
    if (Object.hasOwn(finish, key)) continue;
    if (['depth', 'bevel', 'metalness', 'roughness'].includes(key)) continue;
    if (!Object.hasOwn(stage, key)) throw new Error('Unknown option ' + key);
    if (typeof stage[key] === 'string') {
      if (typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)) throw new Error('Expected #RRGGBB for ' + key);
    } else {
      const [min, max] = limits[key];
      if (!Number.isFinite(value) || value < min || value > max || (['particles', 'seed'].includes(key) && !Number.isInteger(value))) throw new Error('Invalid ' + key);
    }
    stage[key] = value;
  }
  checkMesh(config);
  return { studio, fps, resolution, quality, config, stage, finish };
}

/**
 * One shot from artwork and settings: the checked settings Godot reads, the GLB and the particle targets. `mesher` supplies
 * `extrude(svg, config)` and `binary(group)`, so the caller chooses the DOM (mesh.mjs for the Studio, tree.mjs for the plugin).
 */
export async function shoot({ svg, config: all }, mesher, edit = false, smoke = false) {
  const { studio, fps, resolution, quality, config, stage, finish } = planShot(all);
  const logo = mesher.extrude(svg, config);
  const size = new Box3().setFromObject(logo).getSize(new Vector3());
  const scale = Math.min(5.9 / size.x, 2.9 / size.y, 1.8 / size.z);
  logo.scale.setScalar(scale);
  const data = await mesher.binary(logo);
  return {
    svg,
    config: { ...config, studio, fps, quality },
    data,
    cloud: stage.particles ? points(logo, stage.particles, stage.seed) : null,
    settings: {
      ...stage,
      resolution,
      quality,
      fps,
      ...finish,
      materials,
      rigs,
      title: stage.particles ? 'Genesis' : stage.mist ? 'Monolith' : stage.iridescence ? 'Prism' : 'Turntable',
      looks: edit ? generateVariations({}, stage.seed).map(({ overrides }, i) => ({ label: VARIATION_LABELS[i], values: overrides })) : undefined,
      edit,
      smoke: smoke,
      studio,
    },
  };
}
function validateStudio(studio) {
  if (!studio || typeof studio !== 'object' || Array.isArray(studio)) throw new Error('Invalid studio settings');
  const limits = { exposure: [0, 4], yaw: [-180, 180], drift: [-90, 90], floorY: [-4, -0.5], shadow: [0, 1], reflection: [0, 0.6], focus: [0, 1] };
  for (const [key, v] of Object.entries(studio)) {
    if (key === 'enabled' || key === 'floor') {
      if (typeof v === 'boolean') continue;
    } else if (key === 'hdr') {
      if (v === '') continue;
      if (typeof v === 'string' && /\.(exr|hdr)$/i.test(v)) {
        const stat = fs.statSync(v);
        if (stat.isFile() && stat.size > 0 && stat.size <= 64000000) continue;
      }
    } else if (Object.hasOwn(limits, key) && Number.isFinite(v) && v >= limits[key][0] && v <= limits[key][1]) continue;
    throw new Error('Invalid studio option ' + key);
  }
}
export function writeAssets(dir, shot) {
  fs.writeFileSync(path.join(dir, 'logo.glb'), shot.data);
  if (shot.cloud) fs.writeFileSync(path.join(dir, 'points.bin'), shot.cloud);
  const hdr = shot.config.studio.hdr;
  if (hdr) {
    const name = 'studio' + path.extname(hdr).toLowerCase();
    fs.copyFileSync(hdr, path.join(dir, name));
    shot.settings.studio = { ...shot.config.studio, hdr: name };
  }
}
