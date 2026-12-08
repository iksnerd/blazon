import { contextItems } from '../../core/tokens/contexts.js';
import type { TokenContext, TokenItem } from '../../types/index.js';
import { isObject, OptionError, requireBrand } from '../shared/plugin.js';

// What the plugin reads from brand.json (the `brand` of the request): every token with its type and values, and the contexts, each with the
// tokens it changes. It trusts none of it: a field of the wrong shape is a field that is not there.

export interface TokenRead {
  path: string;
  /** The token's DTCG type; empty when it has none */
  type: string;
  /** brand.json's `resolvedValue`: aliases already replaced. A color is a CSS string and a dimension is `{ value, unit }` */
  resolved: unknown;
  /** brand.json's CSS-ready `value`: "#635DFF", "24px" */
  value: unknown;
}

export interface ContextRead {
  modifier: string;
  context: string;
  tokens: TokenRead[];
  /** Tokens that keep the default's value and say something else (a description, a type, an alias to a token with the same value) */
  metadataChanges: TokenRead[];
  /** The paths of the default's tokens this context leaves out */
  removed: string[];
}

export interface ModifierRead {
  name: string;
  contexts: string[];
}

export interface BrandRead {
  tokens: TokenRead[];
  /** Every resolver modifier with all its contexts, the default included */
  modifiers: ModifierRead[];
  /** The contexts besides the defaults, which brand.json lists with only the tokens each changes */
  contexts: ContextRead[];
  contextNames: Set<string>;
}

const tokensOf = (list: unknown): TokenRead[] =>
  (Array.isArray(list) ? list : []).flatMap((item) =>
    isObject(item) && typeof item.path === 'string'
      ? [{ path: item.path, type: typeof item.type === 'string' ? item.type : '', resolved: item.resolvedValue, value: item.value }]
      : [],
  );

export function readBrand(brand: unknown): BrandRead {
  const root = requireBrand(brand);
  const contexts = (Array.isArray(root.contexts) ? root.contexts : []).flatMap((item) =>
    isObject(item) && typeof item.context === 'string'
      ? [
          {
            modifier: typeof item.modifier === 'string' ? item.modifier : '',
            context: item.context,
            tokens: tokensOf(item.tokens),
            metadataChanges: tokensOf(item.metadataChanges),
            removed: Array.isArray(item.removed) ? item.removed.filter((path): path is string => typeof path === 'string') : [],
          },
        ]
      : [],
  );
  const modifiers = (Array.isArray(root.modifiers) ? root.modifiers : []).flatMap((item) =>
    isObject(item) && typeof item.name === 'string' && Array.isArray(item.contexts)
      ? [{ name: item.name, contexts: item.contexts.filter((name): name is string => typeof name === 'string') }]
      : [],
  );
  return { tokens: tokensOf(root.tokens), modifiers, contexts, contextNames: new Set(contexts.map((item) => item.context)) };
}

/**
 * The brand as the context `modifier=name` resolves it, for the files' main values: the context's changes put over the default's tokens by
 * `contextItems`, which is how every other reader of a context does it. The default context of a modifier has no changes, so it gives the
 * default's tokens. Refuses, with the pairs the brand has, a modifier or a context it does not.
 */
export function inContext(brand: BrandRead, modifier: string, name: string): BrandRead {
  const known = brand.modifiers.flatMap((item) => item.contexts.map((context) => `${item.name}=${context}`));
  const pairs = known.length ? `The contexts are ${known.map((pair) => JSON.stringify(pair)).join(', ')}.` : 'It has no resolver modifiers.';
  const found = brand.modifiers.find((item) => item.name === modifier);
  if (!found) throw new OptionError(`no context "${modifier}=${name}": this brand has no "${modifier}" modifier. ${pairs}`);
  if (!found.contexts.includes(name)) throw new OptionError(`no context "${modifier}=${name}". ${pairs}`);
  const active = brand.contexts.filter((item) => item.modifier === modifier && item.context === name);
  // contextItems works on the stored records field by field; TokenRead is that record under this reader's names, so it passes through whole
  const merged = contextItems(
    brand.tokens as unknown as TokenItem[],
    active as unknown as Pick<TokenContext, 'tokens' | 'metadataChanges' | 'removed'>[],
  ) as unknown as TokenRead[];
  return { ...brand, tokens: merged };
}
