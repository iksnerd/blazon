import { JSDOM } from 'jsdom';
import { build, checkElements, checkMesh, glb, pathsFrom } from './mesh-core.mjs';

const { window } = new JSDOM();

export function extrude(svg, config = {}) {
  checkMesh(config);
  if (/<!DOCTYPE/i.test(svg)) throw new Error('Use plain SVG without a doctype');
  checkElements(new window.DOMParser().parseFromString(svg, 'image/svg+xml').documentElement);
  return build(pathsFrom(svg, window.DOMParser), config);
}

// Called only in the export CLI process.
export const binary = (group) => glb(group, window);
