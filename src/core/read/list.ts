import { TOKEN_TYPES, type BlazonData, type Tier, type TokenType } from '../../types/index.js';
import { LookupError, cleanPath, didYouMean, groupPaths } from './lookup.js';
import { contextFields, contextLabels, inContext, themeNames, type ContextRef, type ReadContext } from './theme.js';

/** The tiers a token can have, as `$extensions["dev.blazon"].tier` writes them. */
export const TIERS = ['primitive', 'semantic', 'component'] as const satisfies readonly Tier[];

/** One line of the token list: enough to pick a path, and to use its value without a second call. */
export interface TokenListing {
  path: string;
  type?: TokenType;
  /** CSS-ready, aliases resolved */
  value: string | number;
  /** The token this one aliases directly */
  aliasOf?: string;
  /** `primitive`, `semantic` or `component`, when the brand writes one */
  tier?: Tier;
  /** With a context: the value in the default tokens, only when the context changes it */
  defaultValue?: string | number;
}

export interface TokenList {
  /** The group asked for, as a clean path; absent for the whole brand */
  group?: string;
  /** The type asked for; absent for every type */
  type?: TokenType;
  /** The tier asked for; absent for every tier */
  tier?: Tier;
  /** The context the values are resolved in, as `modifier=name`; absent for the default tokens */
  context?: string;
  /** The theme the values are resolved in, when that context is one of the `theme` modifier */
  theme?: string;
  /** The names of the brand's themes (the contexts of its resolver `theme` modifier); absent when it has none */
  themes?: string[];
  /** Every context of every resolver modifier as `modifier=name`, defaults included; absent when the brand has no modifier */
  contexts?: string[];
  tokens: TokenListing[];
}

/** Whether `typed` names a group of tokens and not a token. A path that is both is a token. */
export function isGroupPath(data: BlazonData, typed: string): boolean {
  const wanted = cleanPath(typed);
  return !data.tokens.byPath.has(wanted) && groupPaths(data).has(wanted);
}

/**
 * The tokens of the brand, or of one group, in the order the token files write them, optionally only one `$type`.
 * Throws a LookupError for a group that is not there, or a type blazon does not know. Lets an agent find a path to give `describeToken`.
 */
export function listTokens(data: BlazonData, options: { group?: string; type?: string; tier?: string; theme?: string; context?: ReadContext } = {}): TokenList {
  let type: TokenType | undefined;
  if (options.type !== undefined) {
    type = TOKEN_TYPES.find((known) => known === options.type);
    if (!type) throw new LookupError(`no token type "${options.type}"; the types are ${TOKEN_TYPES.join(', ')}.`);
  }
  let tier: Tier | undefined;
  if (options.tier !== undefined) {
    tier = TIERS.find((known) => known === options.tier);
    if (!tier) throw new LookupError(`no tier "${options.tier}"; the tiers are ${TIERS.join(', ')}.`);
  }
  const themes = themeNames(data);
  const contexts = contextLabels(data);
  const context: ContextRef | undefined = options.context ?? options.theme;
  const resolved = context === undefined ? data : inContext(data, context);
  let group: string | undefined;
  if (options.group !== undefined) {
    group = cleanPath(options.group);
    const groups = groupPaths(data);
    if (!groups.has(group)) {
      throw new LookupError(`no group "${group}"${didYouMean(data, group, [...groups])}`);
    }
  }
  const tokens = resolved.tokens.items
    .filter((item) => (group === undefined || item.path.startsWith(`${group}.`)) && (type === undefined || item.type === type) && (tier === undefined || item.blazon.tier === tier))
    .map((item): TokenListing => {
      const was = context === undefined ? undefined : data.tokens.byPath.get(item.path);
      return {
        path: item.path,
        ...(item.type && { type: item.type }),
        value: item.value,
        ...(item.aliasOf && { aliasOf: item.aliasOf }),
        ...(item.blazon.tier && { tier: item.blazon.tier }),
        ...(was && was.value !== item.value && { defaultValue: was.value }),
      };
    });
  return {
    ...(group !== undefined && { group }),
    ...(type && { type }),
    ...(tier && { tier }),
    ...(context !== undefined && contextFields(context)),
    ...(themes.length > 0 && { themes }),
    ...(contexts.length > 0 && { contexts }),
    tokens,
  };
}
