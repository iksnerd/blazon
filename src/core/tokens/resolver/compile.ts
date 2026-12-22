import fs from 'node:fs';
import path from 'node:path';
import type { Finding, ParsedTokens, TokenCombination, TokenContext, TokenItem } from '../../../types/index.js';
import { stripBom } from '../key-lines.js';
import { loadTokenDocuments } from '../merge.js';
import { resolveTokenTree } from '../resolve.js';
import { parseResolver, ResolverError, type ModifierDef, type Resolver } from './parse.js';
import { SourceReader, type Selection } from './sources.js';
import { finding } from '../../checker/catalogue.js';
import { contextRemovals } from '../contexts.js';

export interface ContextCompilation {
  /** The default context, with `contexts` listing what each other context changes */
  tokens: ParsedTokens;
  /** Every non-default context resolved in full, for checking */
  resolved: { context: TokenContext; tokens: ParsedTokens }[];
  /** Every declared combination resolved in full, for checking, one with no CSS of its own included: its contexts may never have met */
  combined: { combination: TokenCombination; tokens: ParsedTokens }[];
}

function selectorFor(modifier: string, context: string, selectors: Record<string, string> | undefined): string {
  const template =
    (selectors && Object.hasOwn(selectors, modifier) ? selectors[modifier] : undefined) ?? (modifier === 'locale' ? ':lang({context})' : `[data-${modifier}="{context}"]`);
  return template.replace(/\{context\}/g, context);
}

function differs(a: TokenItem | undefined, b: TokenItem): boolean {
  return !a || a.value !== b.value || JSON.stringify(a.resolvedValue) !== JSON.stringify(b.resolvedValue);
}

/**
 * The fields beside the value that a context can change and CSS has nothing to say about: how the token is described, and how its value is
 * written. A token pointed at another token that holds the same value has the same CSS and a different `aliasOf`.
 */
const metadata = (t: TokenItem): string => JSON.stringify([t.type, t.description, t.deprecated, t.extensions, t.blazon, t.aliasOf, t.rawValue]);

/** Same CSS value as the default, but described or written differently: the part of a context's difference that CSS has nothing to say about. */
function metadataOnly(a: TokenItem | undefined, b: TokenItem): boolean {
  return a !== undefined && !differs(a, b) && metadata(a) !== metadata(b);
}

/** Every way to pick one non-default context from each modifier, as modifier and context pairs. */
function choices(modifiers: readonly ModifierDef[]): { modifier: string; context: string }[][] {
  return modifiers.reduce<{ modifier: string; context: string }[][]>(
    (picked, modifier) =>
      picked.flatMap((chosen) =>
        Object.keys(modifier.contexts)
          .filter((context) => context !== modifier.default)
          .map((context) => [...chosen, { modifier: modifier.name, context }]),
      ),
    [[]],
  );
}

/**
 * The combinations `blazon.json` declares, each resolved together for every choice of one non-default context per modifier (a default context adds
 * nothing to the defaults, so a choice with one is the other contexts' own block). A block only lists the tokens that differ from what the single-context
 * blocks give when they all apply, in the order `theme.css` writes them, so the combination's block repeats nothing and still wins on specificity.
 * A list that names no modifier of the resolver is a `config-invalid` finding on its index and compiles to nothing.
 */
function compileCombinations(
  declared: readonly (readonly string[])[],
  resolver: Resolver,
  base: ParsedTokens,
  singles: readonly TokenContext[],
  compile: (selection: Selection) => ParsedTokens,
  defaults: Selection,
  selectors: Record<string, string> | undefined,
  problems: Finding[],
): ContextCompilation['combined'] {
  const seen = new Set<string>();
  return declared.flatMap((names, index) => {
    if (names.length === 0) return [];
    const unknown = names.find((name) => !resolver.modifiers.some((m) => m.name === name));
    if (unknown !== undefined) {
      const known = resolver.modifiers.map((m) => `"${m.name}"`).join(', ');
      problems.push(
        finding('config-invalid', {
          path: `combinations[${index}]`,
          message: `combinations[${index}] names "${unknown}", which is not a modifier of the resolver. The modifiers are ${known || 'none: the brand has no resolver modifiers'}`,
        }),
      );
      return [];
    }
    return choices(resolver.modifiers.filter((m) => names.includes(m.name))).flatMap((pick): ContextCompilation['combined'] => {
      const selector = pick.map((p) => selectorFor(p.modifier, p.context, selectors)).join('');
      if (seen.has(selector)) return [];
      seen.add(selector);
      const cascade = new Map(base.byPath);
      for (const single of singles.filter((s) => pick.some((p) => p.modifier === s.modifier && p.context === s.context)))
        for (const token of single.tokens) cascade.set(token.path, token);
      const together = compile({ ...defaults, ...Object.fromEntries(pick.map((p) => [p.modifier, p.context])) });
      return [{ combination: { contexts: pick, selector, tokens: together.items.filter((t) => differs(cascade.get(t.path), t)) }, tokens: together }];
    });
  });
}

/** `collected` is what the reader already found in token files before the resolver failed: those findings are still true. */
function invalid(file: string, message: string, collected: Finding[] = []): ContextCompilation {
  const problems: Finding[] = [finding('resolver-invalid', { path: path.basename(file), message }), ...collected];
  return { tokens: resolveTokenTree({ tokens: [], groupMeta: [], problems }), resolved: [], combined: [] };
}

/**
 * Compiles tokens through a DTCG resolver document: the defaults of every modifier become the main
 * token set, and each other context is resolved with one modifier changed at a time. Spec violations
 * become `resolver-invalid` errors rather than exceptions, like every other token problem.
 */
export function compileWithResolver(
  file: string,
  root: string,
  cssPrefix: string,
  selectors?: Record<string, string>,
  combinations: readonly (readonly string[])[] = [],
): ContextCompilation {
  let resolver: Resolver;
  let reader: SourceReader;
  try {
    resolver = parseResolver(file, JSON.parse(stripBom(fs.readFileSync(file, 'utf-8'))));
    reader = new SourceReader(resolver, root);
  } catch (err) {
    return invalid(file, err instanceof ResolverError ? err.message : `cannot read the resolver document: ${String(err)}`);
  }

  try {
    const defaults: Selection = Object.fromEntries(resolver.modifiers.map((m) => [m.name, m.default]));
    const compile = (selection: Selection) => resolveTokenTree(loadTokenDocuments(reader.documents(selection)), cssPrefix);

    const base = compile(defaults);
    const resolved = resolver.modifiers.flatMap((modifier) =>
      Object.keys(modifier.contexts)
        .filter((context) => context !== modifier.default)
        .map((context) => {
          const tokens = compile({ ...defaults, [modifier.name]: context });
          return {
            context: {
              modifier: modifier.name,
              context,
              selector: selectorFor(modifier.name, context, selectors),
              tokens: tokens.items.filter((t) => differs(base.byPath.get(t.path), t)),
              ...(tokens.items.some((t) => metadataOnly(base.byPath.get(t.path), t)) && {
                metadataChanges: tokens.items.filter((t) => metadataOnly(base.byPath.get(t.path), t)),
              }),
              ...contextRemovals(base, tokens),
            },
            tokens,
          };
        }),
    );

    base.problems.push(...reader.problems);
    const modifiers = resolver.modifiers.map((m) => ({
      name: m.name,
      default: m.default,
      contexts: Object.keys(m.contexts),
      ...(m.description && { description: m.description }),
    }));
    const combined = compileCombinations(
      combinations,
      resolver,
      base,
      resolved.map((r) => r.context),
      compile,
      defaults,
      selectors,
      base.problems,
    );
    const joined = combined.map((c) => c.combination);
    return {
      tokens: { ...base, contexts: resolved.map((r) => r.context), ...(joined.length > 0 && { combinations: joined }), modifiers },
      resolved,
      combined,
    };
  } catch (err) {
    if (err instanceof ResolverError) return invalid(file, err.message, reader.problems);
    throw err;
  }
}
