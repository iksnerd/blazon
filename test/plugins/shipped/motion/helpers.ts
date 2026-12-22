import fs from 'node:fs';
import path from 'node:path';
import { ROOT_DIR } from '../../support/spec.js';
import { tempDir } from '../../../support/project';
import { CHROME } from '../../../support/chrome';
import { shippedRunner } from '../../../support/shipped-runner';
export { CHROME };

// What the motion tests share: the fixtures and the runner that starts the entry as blazon does.

export const ENTRY = path.join(ROOT_DIR, 'src/shipped/motion/main.ts');

/** The ffmpeg these tests encode with: BLAZON_FFMPEG, else the first `ffmpeg` on PATH, else Homebrew's. Empty when there is none. */
export const FFMPEG =
  process.env.BLAZON_FFMPEG ||
  [...(process.env.PATH ?? '').split(path.delimiter), '/opt/homebrew/bin'].map((dir) => path.join(dir, 'ffmpeg')).find((file) => fs.existsSync(file)) ||
  '';
/** ffprobe is shipped with ffmpeg, so it is looked for beside it */
export const FFPROBE = FFMPEG ? path.join(path.dirname(FFMPEG), 'ffprobe') : '';

export const plugin = shippedRunner(ENTRY);

const LOGO = (fill: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 182 40" width="364" height="80"><rect width="182" height="40" fill="${fill}"/></svg>`;

/** A built site that is only the files the sting reads, and a brand as brand.json describes it. */
export const world = (over: { roles?: Record<string, string | undefined>; logo?: Record<string, string | undefined>; brand?: Record<string, string | undefined>; tokens?: object[] } = {}) => {
  const siteDir = tempDir('blazon-motion-site-');
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(siteDir, file)), { recursive: true });
    fs.writeFileSync(path.join(siteDir, file), text);
  };
  write('index.html', '<html></html>');
  write('brand-assets/logos/onlight.svg', LOGO('#1E1F21'));
  write('brand-assets/logos/ondark.svg', LOGO('#F2F0EB'));
  const brand = {
    format: 'blazon-brand',
    version: 2,
    brand: { title: 'Acme Brand Book', description: 'Acme makes anvils, and the brand says so in one line.', ...over.brand },
    theme: { roles: { background: '#F2F0EB', text: '#1E1F21', inverse: '#1E1F21', inverseText: '#F2F0EB', accent: '#FF5A1F', accentText: '#1E1F21', ...over.roles }, tokens: {}, fonts: [] },
    logo: { onLight: 'brand-assets/logos/onlight.svg', onDark: 'brand-assets/logos/ondark.svg', ...over.logo },
    tokens: over.tokens ?? [],
    assets: [],
  };
  return { siteDir, brand };
};

export const run = (w: ReturnType<typeof world>, options: object, env: Record<string, string> = {}) => {
  const outDir = tempDir('blazon-motion-out-');
  const ran = plugin(JSON.stringify({ v: 2, type: 'build', options, brand: w.brand, site_dir: w.siteDir, out_dir: outDir }), env);
  return { ran, outDir, findings: ran.status === 0 ? (JSON.parse(ran.out).findings as { code: string; severity: string; path: string; message: string }[]) : [] };
};
