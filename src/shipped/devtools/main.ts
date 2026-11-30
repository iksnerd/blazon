import fs from 'node:fs';
import path from 'node:path';
import { contrast } from '../shared/color.js';
import { Cannot, runPlugin } from '../shared/plugin.js';
import { siteFile } from '../shared/site.js';
import { contrastFindings, hexOf, over, variantsOf, type VariantName } from './ansi.js';
import { badgeSvg } from './badges.js';
import { bannerSvg, pictureSnippet } from './banner.js';
import { readBrand, readColor, roleColor, type BrandRead, type Rgba } from './brand.js';
import { cliFiles } from './cli.js';
import { darkContext, finding, parseOptions, type Finding, type Options, type Output } from './options.js';
import { jobFor, MANIFEST, NAME } from './request.js';
import { terminalFiles } from './terminal.js';

// blazon.devtools: blazon's build role. Reads one request on standard input and writes the files a developer tool's brand needs into
// out_dir: terminal themes (Ghostty, iTerm2, Windows Terminal, VS Code), a CLI palette (JSON, TypeScript, Go), a README banner from the
// logo, and README badges, with a README.txt that says where each goes. It reads brand.json and the logo files of the built site, so under
// blazon tokens (no site) it answers skipped. The same brand gives the same bytes. It answers {"findings": [...]}. Wrong options are
// findings, not a failure. A broken request is exit 2 with the reason as the first line of standard output, and nothing is written. It
// needs Node and nothing else.

const WHERE: Record<Output, string> = {
  terminal:
    'terminal/ themes for the terminal: ghostty/ goes in ~/.config/ghostty/themes/, iterm2/ is imported in Settings > Profiles > Colors > Color Presets, windows-terminal.json holds the schemes for settings.json, and vscode-*.json merges into a VS Code settings.json',
  cli: 'cli/ the same palette for a command-line program: palette.json, palette.ts and palette.go (package palette)',
  banner: 'banner/ the README banner, light and dark, and README-snippet.md, the <picture> that picks one by color scheme',
  badges: 'badges/ one SVG badge per id, to link from a README',
};

const FALLBACK = { inverse: '#555555', inverseText: '#FFFFFF', accent: '#007EC6', accentText: '#FFFFFF', background: '#FFFFFF', text: '#111111' };
const BADGE_FLOOR = 4.5;

/** A theme role as `#RRGGBB` in `context`, any alpha flattened over white; the fallback when the brand has no such role */
const role = (brand: BrandRead, name: keyof typeof FALLBACK, context?: string): string => {
  const color = roleColor(brand, name, context) ?? readColor(FALLBACK[name])!;
  return hexOf(flat(color));
};
const flat = (color: Rgba): Rgba => over(color, { r: 255, g: 255, b: 255, a: 1 });

/** What one call works from: the brand, the options, the dark context, and the options that were given but wrong (already a finding) */
interface Work {
  brand: BrandRead;
  options: Options;
  dark: string | undefined;
  rejected: ReadonlySet<string>;
  title: string;
}

function palettes({ brand, options, dark, rejected, title }: Work, findings: Finding[], files: Map<string, string>): void {
  const wanted = options.outputs.filter((output) => output === 'terminal' || output === 'cli');
  if (!wanted.length) return;
  if (!options.ansi) {
    // A wrong ansi option is already an option-invalid finding; only an absent one needs saying
    if (!rejected.has('ansi'))
      findings.push(
        finding(
          'ansi-unset',
          'info',
          'options.ansi',
          `${wanted.join(' and ')} need the ansi option, which maps each terminal slot to a color token; blazon does not guess a brand's colors, so nothing was written for them`,
        ),
      );
    return;
  }
  const variants = variantsOf(brand, options.ansi, dark);
  findings.push(...contrastFindings(variants, options.minContrast));
  if (wanted.includes('terminal')) for (const [file, data] of terminalFiles(title, options.name, variants)) files.set(file, data);
  if (wanted.includes('cli')) for (const [file, data] of cliFiles(variants)) files.set(file, data);
}

function banners({ brand, options, dark, rejected, title }: Work, siteDir: string, findings: Finding[], files: Map<string, string>): void {
  if (!options.outputs.includes('banner')) return;
  const banner = options.banner;
  if (!banner) {
    if (!rejected.has('banner')) findings.push(finding('banner-unset', 'info', 'options.banner', 'the banner needs banner.tagline, so none was drawn'));
    return;
  }
  const drawn: VariantName[] = [];
  const variants: [VariantName, 'onLight' | 'onDark', string | undefined][] = [
    ['light', 'onLight', undefined],
    ...(dark === undefined ? [] : [['dark', 'onDark', dark] as [VariantName, 'onDark', string]]),
  ];
  for (const [name, which, context] of variants) {
    const file = brand.logo[which];
    const bytes = file === undefined ? undefined : siteFile(siteDir, file);
    const missing =
      file === undefined
        ? `the brand has no logo.${which}, so the ${name} banner was not drawn`
        : !bytes
          ? `logo.${which} names ${file}, which the built site does not have, so the ${name} banner was not drawn`
          : !/\.svg$/i.test(file)
            ? `logo.${which} is ${file}, not an SVG file, so the ${name} banner was not drawn`
            : undefined;
    if (missing) {
      findings.push(finding('logo-missing', 'warning', `logo.${which}`, missing));
      continue;
    }
    try {
      const svg = bannerSvg({
        width: banner.width,
        height: banner.height,
        background: role(brand, 'background', context),
        text: role(brand, 'text', context),
        tagline: banner.tagline,
        fontStack: brand.fontStack,
        logoSvg: bytes!.toString('utf-8'),
      });
      files.set(`banner/banner-${name}.svg`, svg);
      drawn.push(name);
    } catch (error) {
      if (!(error instanceof Cannot)) throw error;
      findings.push(finding('logo-missing', 'warning', `logo.${which}`, `logo.${which} (${file}) cannot go in the banner: ${error.message}; the ${name} banner was not drawn`));
    }
  }
  // With one banner drawn, both sources of the <picture> name it
  const file = (name: VariantName) => `banner/banner-${drawn.includes(name) ? name : drawn[0]}.svg`;
  if (drawn.length) files.set('banner/README-snippet.md', pictureSnippet(file('light'), file('dark'), title));
}

function badges({ brand, options, rejected }: Work, findings: Finding[], files: Map<string, string>): void {
  if (!options.outputs.includes('badges')) return;
  if (!options.badges) {
    if (!rejected.has('badges')) findings.push(finding('badges-unset', 'info', 'options.badges', 'badges lists no badge, so none was drawn'));
    return;
  }
  const labelFill = role(brand, 'inverse');
  const labelText = role(brand, 'inverseText');
  const messageText = role(brand, 'accentText');
  for (const [at, badge] of options.badges.entries()) {
    const messageFill = badge.color === undefined ? role(brand, 'accent') : hexOf(flat(brand.colors.get(badge.color)!));
    for (const [part, fill, text] of [
      ['label', labelFill, labelText],
      ['message', messageFill, messageText],
    ] as const) {
      const ratio = contrast(rgbOf(text), rgbOf(fill));
      if (ratio < BADGE_FLOOR)
        findings.push(
          finding('badge-contrast', 'warning', `options.badges[${at}]`, `the ${part} of badge ${badge.id} is ${text} on ${fill}, ${ratio.toFixed(2)}:1, under ${BADGE_FLOOR}:1`),
        );
    }
    files.set(`badges/${badge.id}.svg`, badgeSvg({ label: badge.label, message: badge.message, labelFill, labelText, messageFill, messageText, fontStack: brand.fontStack }));
  }
}

const rgbOf = (hex: string): [number, number, number] => {
  const color = readColor(hex)!;
  return [color.r, color.g, color.b];
};

async function build(text: string): Promise<{ findings: Finding[] }> {
  const job = jobFor(text);
  const brand = readBrand(job.brand);
  const { options, findings, rejected } = parseOptions(job.options, brand);
  const work: Work = { brand, options, dark: darkContext(options, brand), rejected, title: brand.title ?? options.name };

  const files = new Map<string, string>();
  palettes(work, findings, files);
  banners(work, job.siteDir, findings, files);
  badges(work, findings, files);

  const written = options.outputs.filter((output) => [...files.keys()].some((file) => file.startsWith(`${output}/`)));
  if (written.length)
    files.set('README.txt', `Files for a developer tool's brand, written by blazon.devtools from brand.json.\n\n${written.map((output) => WHERE[output]).join('\n')}\n`);

  // Written once, whole, in path order, after the work is done: a call that ends earlier leaves out_dir empty
  for (const [file, data] of [...files].sort(([a], [b]) => (a < b ? -1 : 1))) {
    fs.mkdirSync(path.dirname(path.join(job.outDir, file)), { recursive: true });
    fs.writeFileSync(path.join(job.outDir, file), data);
  }
  return { findings };
}

// Not a top-level await: the built program is CommonJS (scripts/build-plugins.mjs), which has none.
void runPlugin(process.argv.slice(2), MANIFEST, build, 'the developer tool files could not be written', NAME).then((code) => {
  process.exitCode = code;
});
