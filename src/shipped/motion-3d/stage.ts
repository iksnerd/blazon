import type { Plan } from './options.js';
import fs from 'node:fs';
import path from 'node:path';
import { launchChrome, closeChrome } from '../shared/chrome.js';
import { guardNetwork } from '../shared/network.js';
import { shoot, writeAssets } from '../../../scripts/cinematic/prepare-core.mjs';
import { readTree, treeMesher } from '../../../scripts/cinematic/tree.mjs';
import stageScript from '../../../scripts/cinematic/stage.gd?raw';
import lightingScript from '../../../scripts/cinematic/studio_lighting.gd?raw';
import finishShader from '../../../scripts/cinematic/finish.gdshader?raw';

// A 3D look: the Cinematic Studio's own scene (scripts/cinematic), bundled into the plugin. Chrome parses the SVG offline and
// hands back a tree of elements and attributes; three extrudes it under Node; Godot gets a GLB and numbers, never the SVG.

/** The logo could not be made into a solid: it is not an SVG, or it holds something the extruder does not read. */
export class LogoError extends Error {}

/** The SVG text of a `data:` logo address, or LogoError when the logo is another kind of image. */
export function svgOf(logo: string): string {
  const match = /^data:image\/svg\+xml(;[^,]*)?,(.*)$/s.exec(logo);
  if (!match) throw new LogoError('A 3D look extrudes the logo, so it needs an SVG logo. This theme has another kind of image');
  return /;base64$/i.test(match[1] ?? '') ? Buffer.from(match[2]!, 'base64').toString('utf-8') : decodeURIComponent(match[2]!);
}

/** The element tree of `svg`, as Chrome parses it in a page that loads nothing. */
async function parse(svg: string, name: string): Promise<unknown> {
  const browser = await launchChrome(process.env, 'read a logo');
  try {
    const page = await browser.newPage();
    await guardNetwork(page, { page: name, remote: 'none' });
    await page.setContent('<!doctype html><title>logo</title>');
    return await page.evaluate(readTree, svg);
  } finally {
    await closeChrome(browser);
  }
}

/**
 * Writes the Godot project of one shot into `folder`: the scene, the Studio's scripts, the GLB and its settings. With `isTransparent` the
 * stage draws no backdrop, and Godot saves the frames with an alpha channel.
 */
export async function writeStage(
  folder: string,
  name: string,
  svg: string,
  config: Record<string, unknown>,
  size: { width: number; height: number },
  isTransparent: boolean,
  quality: Plan['quality'],
): Promise<void> {
  const tree = await parse(svg, name);
  let shot;
  try {
    shot = await shoot({ svg, config }, treeMesher(tree));
  } catch (error) {
    throw new LogoError(error instanceof Error ? error.message : String(error));
  }
  const file = (leaf: string) => path.join(folder, leaf);
  writeAssets(folder, shot);
  fs.writeFileSync(file('settings.json'), JSON.stringify({ ...shot.settings, transparent: isTransparent, quality }));
  fs.writeFileSync(file('studio_lighting.gd'), lightingScript);
  fs.writeFileSync(file('finish.gdshader'), finishShader);
  fs.writeFileSync(file('stage.gd'), stageScript);
  fs.writeFileSync(
    file('project.godot'),
    `config_version=5
[application]
config/name="BlazonStage"
run/main_scene="res://stage.tscn"
[display]
window/size/mode=1
window/size/viewport_width=${size.width}
window/size/viewport_height=${size.height}
[rendering]
renderer/rendering_method="mobile"
${isTransparent ? 'viewport/transparent_background=true\n' : ''}`,
  );
  fs.writeFileSync(
    file('stage.tscn'),
    `[gd_scene format=3]
[ext_resource type="Script" path="res://stage.gd" id="1"]
[node name="Stage" type="Node3D"]
script = ExtResource("1")
`,
  );
}
