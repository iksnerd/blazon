import { artwork } from './artwork.mjs';
import { extrude, binary } from './mesh.mjs';
import { shoot } from './prepare-core.mjs';

export { RESOLUTIONS, writeAssets } from './prepare-core.mjs';

export const prepare = (input, settings, edit = false, smoke = false) => shoot(artwork(input, settings), { extrude, binary }, edit, smoke);

/** A shot from SVG text that is already in hand, with the Studio's DOM: what a look switch uses, since the file may have changed. */
export const prepareSvg = (svg, config, edit = false) => shoot({ svg, config }, { extrude, binary }, edit);
