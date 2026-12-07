import type { BrandRead, PressAsset } from './brand.js';
import { holdBack } from './logos.js';
import { fileName, finding, type Finding } from './options.js';
import { altOf } from './manifest.js';

// The `press` category (unless it is marked experimental or reference): photos, screenshots and the like, for a journalist to use. Its files are copied to press/ as they are. A file
// nobody has checked is held back as a logo is (holdBack). Each needs an `alt` in its sidecar, and one without is still in the kit.

export const CATEGORY = 'press';

export interface Pressed {
  asset: PressAsset;
  /** The path inside the kit, such as press/team.jpg */
  kitPath: string;
  alt?: string;
}

/** The kit path for `base`, kept apart from the paths taken (compared without case, since a zip may be unpacked on a system that folds it): the asset id first, then a number */
function freePath(base: string, id: string, taken: Set<string>): string {
  let name = base;
  for (let attempt = 1; taken.has(`press/${name}`.toLowerCase()); attempt++) name = attempt === 1 ? `${id}-${base}` : `${id}-${attempt}-${base}`;
  taken.add(`press/${name}`.toLowerCase());
  return `press/${name}`;
}

export function choosePress(brand: BrandRead): { chosen: Pressed[]; findings: Finding[] } {
  const findings: Finding[] = [];
  const pool = [...brand.assets.values()].filter((asset) => asset.category === CATEGORY && !brand.notForOutsiders.has(asset.category));
  pool.sort((a, b) => (a.meta.order ?? Infinity) - (b.meta.order ?? Infinity) || a.id.localeCompare(b.id));
  const chosen: Pressed[] = [];
  const taken = new Set<string>();
  for (const asset of pool) {
    const why = holdBack(asset);
    if (why) {
      findings.push(finding('press-left-out', 'warning', asset.id, `${asset.id} is left out of the kit because ${why}`));
      continue;
    }
    const base = fileName(asset.file.split('/').pop()!);
    const kitPath = freePath(base, fileName(asset.id), taken);
    const alt = altOf(asset.meta.alt);
    if (!alt)
      findings.push(
        finding('press-no-alt', 'warning', asset.id, `${asset.id} has no alt in its sidecar, so the kit's manifest says nothing about what it shows; add "alt", one plain line`),
      );
    chosen.push({ asset, kitPath, ...(alt && { alt }) });
  }
  return { chosen, findings };
}
