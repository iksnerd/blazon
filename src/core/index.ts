import fs from 'node:fs';
import path from 'node:path';
import type { Asset, Finding, BlazonConfig, BlazonData, LogoSet, ParsedTokens, TokenContext, Vocabulary } from '../types/index.js';
import { loadTokenTree } from './tokens/load.js';
import { resolveTokenTree } from './tokens/resolve.js';
import { DEFAULT_RESOLVER_FILE } from './tokens/resolver/parse.js';
import { compileWithResolver, type ContextCompilation } from './tokens/resolver/compile.js';
import { parseDocs } from './docs/parser.js';
import { readContextScope } from './context-scope.js';
import { directiveFindings } from './docs/directives.js';
import { fontMetaFindings } from './checker/font-meta.js';
import { CONFIGURED_LOGO_VARIANTS, logoRuleFindings } from './checker/logo-rules.js';
import { outputDirProblems } from './outputs.js';
import { outsideProject } from './inputs.js';
import { DEFAULT_VIEWER_OPTIONS } from './config/defaults.js';
import { resolveConfig } from './config/validate.js';
import { resolveVocabulary } from './config/vocabulary.js';
import { configuredSections, missingSections } from './docs/sections.js';
import { scanIconSets } from './icons/icon-sets.js';
import { unitFindings } from './assets/measure.js';
import {
  absentLocalCategories,
  absentLocalFindings,
  assetCategoryInfo,
  categoryDirs,
  oversizedFindings,
  ungatedAssetIds,
  resolveCategories,
  ruleFindings,
  unusedFindings,
} from './assets/categories.js';
import { scanAssets } from './assets/scanner.js';
import { colorwayFindings } from './logo/colorways.js';
import { initiativeFindings, replacementFindings } from './assets/sidecar.js';
import { checkTokens } from './checker/index.js';
import { withoutCascade } from './checker/cascade.js';
import { fileNameOf } from './assets/representations.js';
import { onePerAssetId, staleApprovals } from './checker/approvals.js';
import { resolveTheme } from './brand-theme.js';
import { starterFileFindings, starterLogoFindings } from './starter.js';
import { declareInks, loadLogo, logoFiles } from './logo.js';
import { fontFindings, loadFonts } from './fonts.js';
import { logoSurfaceFindings } from './checker/logo-surfaces.js';
import { pageTokenFindings } from './checker/page-tokens.js';
import { keyLines } from './tokens/key-lines.js';
import { finding } from './checker/catalogue.js';
import { compareFindings } from './order.js';

/** The other contexts and the declared combinations of a compile, resolved in full. */
type Variants = Pick<ContextCompilation, 'resolved' | 'combined'>;

export { emitTokenOutputs, planTokenOutputs } from './emit.js';
export { outputDirProblems } from './outputs.js';
export { assertCanWrite, writeBlockers, type WriteOptions } from './preflight.js';

/** `site.image` names a file the book serves: an image of `assetsDir`. Otherwise the preview picture is a dead address. */
function siteImageFindings(config: BlazonConfig, served: string[]): Finding[] {
  const image = config.site?.image;
  if (image === undefined || served.includes(image)) return [];
  return [
    finding('config-invalid', {
      path: 'site.image',
      message: `site.image "${image}" is not an image in assetsDir (${config.assetsDir}); the images are: ${served.slice(0, 5).join(', ') || 'none'}`,
    }),
  ];
}

/** The sentences of outputDirProblems (outputs.ts) as findings, one error each. */
function outputDirFindings(config: BlazonConfig, cwd: string): Finding[] {
  return outputDirProblems(config, cwd).map((message) => finding('output-dirs-overlap', { path: 'blazon.json', message }));
}

/**
 * Compiles all source files into unified BlazonData in-memory
 */
export async function compileBlazonData(input: BlazonConfig, cwd: string = process.cwd()): Promise<BlazonData> {
  // A key that is wrong is reported and left out, so the rest of the compile never sees it
  const { config, problems: configProblems } = resolveConfig(input as unknown as Record<string, unknown>);
  // A folder or resolver outside the project is reported and not read: nothing in it reaches the data
  const outside = outsideProject(config, cwd);
  const refused = (key: string) => outside.some((f) => f.path === key);
  const tokensDirPath = path.resolve(cwd, config.tokensDir);
  const docsDirPath = path.resolve(cwd, config.docsDir);
  const assetsDirPath = path.resolve(cwd, config.assetsDir);

  // 1. Tokens: through the DTCG resolver document when there is one, else every file in tokensDir
  const resolverPath = path.resolve(cwd, config.resolver ?? DEFAULT_RESOLVER_FILE);
  const resolverExists = fs.existsSync(resolverPath);
  const emptyTree = { tokens: [], groupMeta: [], problems: [] };
  const compiled = refused('resolver')
    ? { tokens: resolveTokenTree(emptyTree, config.cssPrefix), resolved: [], combined: [] }
    : resolverExists
      ? compileWithResolver(resolverPath, cwd, config.cssPrefix, config.contextSelectors, config.combinations)
      : { tokens: resolveTokenTree(refused('tokensDir') ? emptyTree : loadTokenTree(tokensDirPath, cwd), config.cssPrefix), resolved: [], combined: [] };
  const resolvedTokens = compiled.tokens;
  const missingResolver: Finding[] =
    config.resolver && !resolverExists ? [finding('resolver-invalid', { path: config.resolver, message: `resolver ${config.resolver} does not exist` })] : [];

  // A hidden picker that names no modifier hides nothing, so it is a typo to say so
  const modifierNames = (resolvedTokens.modifiers ?? []).map((m) => m.name);
  const viewerProblems: Finding[] = (config.viewer?.hiddenPickers ?? []).flatMap((name, index) => {
    if (modifierNames.includes(name)) return [];
    const known = modifierNames.map((n) => `"${n}"`).join(', ') || 'none: the brand has no resolver modifiers';
    const message = `viewer.hiddenPickers[${index}] names "${name}", which is not a modifier of the resolver. The modifiers are ${known}`;
    return [finding('config-invalid', { path: `viewer.hiddenPickers[${index}]`, message })];
  });

  // 2. Docs
  const { vocabulary, sections } = resolveVocabulary(config);
  const validSections = sections.map((section) => section.id);
  const docProblems: Finding[] = [];
  const docs = refused('docsDir') ? [] : parseDocs(docsDirPath, docProblems, validSections, cwd);
  // A page's `context` is checked against the resolver's modifiers, as a sidecar's is by the scanner
  for (const doc of docs) {
    const { scope, errors } = readContextScope(doc.meta.context, resolvedTokens.modifiers ?? []);
    if (scope) doc.context = scope;
    docProblems.push(...errors.map((message) => finding('context-scope-invalid', { path: doc.filePath, message })));
  }
  docProblems.push(...missingSections(docs, configuredSections(config.sections, validSections, docProblems), validSections));

  // 3. Assets
  const assetProblems: Finding[] = [];
  const categories = resolveCategories(config.assets, cwd);
  const assets = scanAssets(refused('assetsDir') ? path.join(cwd, '\0') : assetsDirPath, {
    tokens: resolvedTokens,
    problems: assetProblems,
    extraRoots: categories.roots,
    lockups: vocabulary.lockups,
  });
  // An experimental category holds explorations and a reference category holds material kept for comparison: a sidecar's review is data there, and its warnings do not gate the book
  assetProblems.splice(0, assetProblems.length, ...onePerAssetId(assetProblems, assets.all));
  const ungated = ungatedAssetIds(assets, categories.configs);
  assetProblems.splice(0, assetProblems.length, ...assetProblems.filter((f) => !((f.code === 'review-pending' || f.code === 'asset-review-missing') && ungated.has(f.path))));
  assetProblems.push(
    ...categories.problems,
    ...unusedFindings(assets, categories.configs),
    ...ruleFindings(assets, categories.configs),
    ...unitFindings(assets.all),
    ...oversizedFindings(assets.all),
  );
  // A local category with no image was not made in this checkout: one note, and none of the findings that follows from it
  const absentLocal = absentLocalCategories(assets, categories.configs);
  const inAbsentLocal = (file: string) => absentLocal.has(path.relative(assetsDirPath, path.resolve(cwd, file)).split(path.sep)[0]!);
  const localProblems = [
    ...absentLocalFindings(absentLocal, categories.configs),
    ...replacementFindings(assets.all, absentLocal),
    ...initiativeFindings(assets.all, absentLocal),
    ...colorwayFindings(assets.all, resolvedTokens.items, absentLocal, new Set(resolvedTokens.unresolved)),
    ...assetProblems.filter((f) => !(f.code === 'asset-sidecar-orphaned' && absentLocal.has(f.path.split('/')[0]!))),
  ];

  const icons = scanIconSets(config.iconSets, cwd);
  const theme = resolveTheme(config, resolvedTokens);
  const fonts = loadFonts(config.fonts, cwd);
  const logo = loadLogo(config, cwd, inAbsentLocal);
  const logoIsAbsentLocal = !logo.set && logoFiles(config).some(inAbsentLocal);
  const directives = directiveFindings(docs, {
    tokens: resolvedTokens,
    assets,
    hasLogo: Boolean(logo.set),
    iconSets: icons.iconSets,
    absentLocal,
    logoIsAbsentLocal,
    ungated,
    hasEmailSignature: Boolean(config.emailSignature),
  });

  // A finding about a token or an asset says which file to open: tokens are in the tokens folder, assets in the assets folder
  const files = new Map<string, string>();
  const inProject = (dir: string, file: string): string => path.relative(cwd, path.join(dir, file)).split(path.sep).join('/');
  // Every token file is named from the project root, whichever loader read it; a source written inside a resolver document is the resolver
  const resolverFile = path.relative(cwd, resolverPath).split(path.sep).join('/');
  for (const item of resolvedTokens.items) files.set(item.path, item.file.replace(/ \(inline\)$/, ''));
  // an id with several files is one asset: its findings name the first file in byte order of the file names, the order its fingerprint uses
  const firstFile = new Map<string, Asset>();
  const nameBytes = (asset: Asset) => Buffer.from(fileNameOf(asset));
  for (const asset of assets.all) {
    const held = firstFile.get(asset.id);
    if (!held || Buffer.compare(nameBytes(asset), nameBytes(held)) < 0) firstFile.set(asset.id, asset);
  }
  for (const [id, asset] of firstFile) files.set(id, inProject(assetsDirPath, asset.filePath));
  // and a token's finding also says which line of that file its key is on
  const keys = new Map<string, Map<string, number>>();
  const lineIn = (file: string, tokenPath: string): number | undefined => {
    if (!keys.has(file)) {
      let text = '';
      try {
        text = fs.readFileSync(path.join(cwd, file), 'utf-8');
      } catch {
        // a file that cannot be read has no lines to point at
      }
      keys.set(file, keyLines(text));
    }
    return keys.get(file)!.get(tokenPath);
  };
  const tokenPaths = new Set(resolvedTokens.items.map((item) => item.path));
  const located = (finding: Finding): Finding => {
    const file = finding.file ?? files.get(finding.path);
    if (file === undefined || finding.line !== undefined) return finding;
    // The keys of a resolver document are not token paths, so a token written inside it has no line of its own
    const line = (tokenPaths.has(finding.path) || finding.context !== undefined) && file !== resolverFile ? lineIn(file, finding.path) : undefined;
    return { ...finding, file, ...(line !== undefined && { line }) };
  };

  const noTokens: Finding[] =
    resolvedTokens.items.length === 0
      ? [finding('tokens-missing', { path: path.relative(cwd, tokensDirPath) || config.tokensDir, message: 'the tokens folder holds no tokens, so the book has nothing to show' })]
      : [];

  return {
    title: config.title,
    description: config.description,
    tokens: resolvedTokens,
    findings: withoutCascade(
      [
        ...configProblems,
        ...outside,
        ...noTokens,
        ...outputDirFindings(config, cwd),
        ...siteImageFindings(
          config,
          assets.all.map((asset) => asset.filePath),
        ),
        ...contextFindings(resolvedTokens, compiled, vocabulary, [...CONFIGURED_LOGO_VARIANTS, ...assets.logos.map((a) => a.id)], resolverFile),
        ...missingResolver,
        ...docProblems,
        ...viewerProblems,
        ...starterFileFindings(cwd, { docs: config.docsDir, tokens: config.tokensDir, assets: config.assetsDir }),
        ...starterLogoFindings(cwd, logoFiles(config)),
        ...localProblems,
        ...icons.problems,
        ...theme.problems,
        ...fonts.problems,
        ...fontFindings(resolvedTokens, fonts),
        ...logo.problems,
        ...staleApprovals(resolvedTokens, assets.all, { assetsDir: assetsDirPath, dirs: categoryDirs(config.assets, cwd) }),
        ...logoContextFindings(logo.set, config, theme, resolvedTokens, compiled),
        ...pageTokenFindings(docs, resolvedTokens.items),
        ...directives,
      ].map(located),
    ).sort(compareFindings),
    theme: theme.values,
    themeTokens: theme.tokens,
    fonts: fonts.stylesheets,
    ...(fonts.licenses.length > 0 && { fontLicenses: fonts.licenses }),
    ...(logo.set && { logo: declareInks(logo.set, config, cwd, assets) }),
    docs,
    assets,
    iconSets: icons.iconSets,
    assetCategories: assetCategoryInfo(assets, categories.configs),
    vocabulary,
    sections,
    siteLinks: config.siteLinks ?? [],
    ...(config.site?.url && { site: { url: config.site.url.replace(/\/$/, ''), ...(config.site.image && { image: config.site.image }) } }),
    ...(config.emailSignature && { emailSignature: config.emailSignature }),
    viewer: { ...DEFAULT_VIEWER_OPTIONS, ...config.viewer },
  };
}

/**
 * The findings of the default context, then what each other context adds, then what each declared combination adds, the last two tagged
 * ("locale=ja", "theme=dark,product=mobile"). A context never repeats the default. A combination repeats neither the default, any single
 * context, nor a smaller combination made of some of its contexts.
 */
function acrossContexts(base: ParsedTokens, compiled: Variants, findingsOf: (tokens: ParsedTokens) => Finding[]): Finding[] {
  const key = (f: Finding) => `${f.code}\u0000${f.path}\u0000${f.message}`;
  const tagged = (found: Finding[], tokens: ParsedTokens, context: string) =>
    found.map((f) => {
      // The file is the one this context's token was written in, not the default context's
      const file = tokens.items.find((item) => item.path === f.path)?.file.replace(/ \(inline\)$/, '');
      return { ...f, context, ...(f.file === undefined && file !== undefined && { file }) };
    });
  const label = (c: { modifier: string; context: string }) => `${c.modifier}=${c.context}`;

  const baseFindings = findingsOf(base);
  const seen = new Set(baseFindings.map(key));
  const singles = compiled.resolved.flatMap(({ context, tokens }) => {
    const found = findingsOf(tokens);
    return tagged(
      found.filter((f) => !seen.has(key(f))),
      tokens,
      label(context),
    );
  });
  for (const f of singles) seen.add(key(f));

  const checked: { parts: string[]; keys: Set<string> }[] = [];
  const together = [...compiled.combined]
    .sort((a, b) => a.combination.contexts.length - b.combination.contexts.length)
    .flatMap(({ combination, tokens }) => {
      const parts = combination.contexts.map(label);
      const found = findingsOf(tokens);
      const within = checked.filter((c) => c.parts.every((part) => parts.includes(part)));
      checked.push({ parts, keys: new Set(found.map(key)) });
      return tagged(
        found.filter((f) => !seen.has(key(f)) && !within.some((c) => c.keys.has(key(f)))),
        tokens,
        parts.join(','),
      );
    });

  return [...baseFindings, ...singles, ...together];
}

/**
 * `logo-contrast-insufficient` for the default context, plus what another context or combination adds by changing a theme role's token (a
 * dark theme's background), tagged with it. The theme roles are resolved again from those tokens, as the book's mode switch does.
 */
function logoContextFindings(logo: LogoSet | undefined, config: BlazonConfig, theme: ReturnType<typeof resolveTheme>, base: ParsedTokens, compiled: Variants): Finding[] {
  return acrossContexts(base, compiled, (tokens) => {
    const roles = tokens === base ? theme : resolveTheme(config, tokens);
    return logoSurfaceFindings(logo, roles.values, roles.tokens, tokens.items);
  });
}

/** How many removed paths the note names before it says "and N more" */
const REMOVED_SHOWN = 5;

/**
 * `context-css-unchanged`: the default's tokens a context leaves out keep the default's value in the CSS, which cannot remove a custom property.
 * theme.css is written for every project, so there is one note per context that removes tokens, filed under the resolver that declares the context.
 */
function removalFallback(context: TokenContext, resolverFile: string): Finding[] {
  const removed = context.removed ?? [];
  if (removed.length === 0) return [];
  const name = `${context.modifier}=${context.context}`;
  const shown = removed.slice(0, REMOVED_SHOWN).join(', ');
  const more = removed.length > REMOVED_SHOWN ? ` ... and ${removed.length - REMOVED_SHOWN} more` : '';
  const count = removed.length === 1 ? '1 token' : `${removed.length} tokens`;
  return [
    finding('context-css-unchanged', {
      path: resolverFile,
      context: name,
      file: resolverFile,
      message: `the ${context.context} context of the ${context.modifier} modifier leaves out ${count} the default has (${shown}${more}), but theme.css and the other CSS keep the default value for them under \`${context.selector}\``,
    }),
  ];
}

/** Check findings in the default context, every other context and every declared combination (`acrossContexts`), and the CSS removal notes. */
function contextFindings(base: ParsedTokens, compiled: Variants, vocabulary: Vocabulary, logoVariants: readonly string[], resolverFile: string): Finding[] {
  const findingsOf = (tokens: ParsedTokens) => [
    ...checkTokens({ tokens, vocabulary }).all,
    ...fontMetaFindings(tokens.items, tokens.groupMeta),
    ...logoRuleFindings(tokens.items, tokens.groupMeta, logoVariants),
  ];
  return [...acrossContexts(base, compiled, findingsOf), ...compiled.resolved.flatMap(({ context }) => removalFallback(context, resolverFile))];
}
