import type { BlazonData } from '../../types/index.js';
import { contextGroups, contextItems } from '../tokens/contexts.js';
import { LookupError } from './lookup.js';

/** The modifier `--theme` names a context of. */
export const THEME_MODIFIER = 'theme';

/** One context of one resolver modifier, such as `surface=landing`. */
export interface ReadContext {
  modifier: string;
  name: string;
}

/**
 * What a read takes to name a context: a bare string is a context of the `theme` modifier, as `--theme` and `theme` always were, and a list is
 * contexts of different modifiers together, which the brand must declare in `combinations` (blazon.json).
 */
export type ContextRef = string | ReadContext | readonly ReadContext[];

const contextOf = (ref: string | ReadContext): ReadContext => (typeof ref === 'string' ? { modifier: THEME_MODIFIER, name: ref } : ref);
const isCombination = (ref: ContextRef): ref is readonly ReadContext[] => typeof ref !== 'string' && Array.isArray(ref);

/** `modifier=name`, the form `--context` and the `context` argument take and the answers give. */
export const contextLabel = (ref: ContextRef): string => {
  if (isCombination(ref)) return ref.map(contextLabel).join(',');
  const { modifier, name } = contextOf(ref as string | ReadContext);
  return `${modifier}=${name}`;
};

/** How a message names the context: `theme "dark"` for a theme, `context "surface=landing"` for any other. */
export const contextPhrase = (ref: ContextRef): string => {
  if (isCombination(ref)) return `context "${contextLabel(ref)}"`;
  const { modifier, name } = contextOf(ref as string | ReadContext);
  return modifier === THEME_MODIFIER ? `theme "${name}"` : `context "${contextLabel(ref)}"`;
};

/** The fields an answer carries for the context it was resolved in: `context` always, and `theme` too when the context is one of the theme modifier. */
export function contextFields(ref: ContextRef): { theme?: string; context: string } {
  if (isCombination(ref)) return { context: contextLabel(ref) };
  const { modifier, name } = contextOf(ref as string | ReadContext);
  return { ...(modifier === THEME_MODIFIER && { theme: name }), context: contextLabel(ref) };
}

/** The names of the contexts of the resolver's `theme` modifier, in the resolver's order; empty when the brand has no such modifier. */
export function themeNames(data: BlazonData): string[] {
  return data.tokens.modifiers?.find((m) => m.name === THEME_MODIFIER)?.contexts ?? [];
}

/** Every context of every resolver modifier as `modifier=name`, defaults included, in the resolver's order; empty when the brand has no modifier. */
export function contextLabels(data: BlazonData): string[] {
  return (data.tokens.modifiers ?? []).flatMap((m) => m.contexts.map((name) => `${m.name}=${name}`));
}

/**
 * The brand as the context `ref` resolves it: its changes put over the default tokens by `contextItems` and over the default's groups by
 * `contextGroups`. A token the context removed is not in it. A theme is refused with the themes, any other context with every `modifier=name` pair.
 */
export function inContext(data: BlazonData, ref: ContextRef): BlazonData {
  if (isCombination(ref)) return inCombination(data, ref);
  const { modifier: modifierName, name } = contextOf(ref as string | ReadContext);
  const isTheme = modifierName === THEME_MODIFIER;
  const modifier = data.tokens.modifiers?.find((m) => m.name === modifierName);
  const known = contextLabels(data);
  const pairs = known.map((label) => `"${label}"`).join(', ');
  if (!modifier) {
    if (isTheme) throw new LookupError(`no theme "${name}": this brand has no resolver "${THEME_MODIFIER}" modifier, so it has no themes.`);
    throw new LookupError(
      `no context "${contextLabel(ref)}": this brand has no resolver "${modifierName}" modifier.${known.length > 0 ? ` The contexts are ${pairs}.` : ' It has no resolver modifiers.'}`,
    );
  }
  if (!modifier.contexts.includes(name)) {
    if (isTheme) throw new LookupError(`no theme "${name}". The themes are ${modifier.contexts.map((c) => `"${c}"`).join(', ')}.`);
    throw new LookupError(`no context "${contextLabel(ref)}". The contexts are ${pairs}.`);
  }
  const active = (data.tokens.contexts ?? []).filter((c) => c.modifier === modifierName && c.context === name);
  const items = contextItems(data.tokens.items, active);
  const groupMeta = contextGroups(data.tokens.groupMeta, active);
  return { ...data, tokens: { ...data.tokens, items, groupMeta, byPath: new Map(items.map((t) => [t.path, t])) } };
}

/**
 * The brand with several contexts together. Each must exist; the ones that are a modifier's default add nothing, and what is left must be a combination the
 * brand declares in `combinations` (blazon.json), since only a declared one was resolved. Its tokens go over the single contexts' result whole, so a value that
 * the combination returns to the default's is the default's. A description or a removal that only the combination makes is not applied.
 */
function inCombination(data: BlazonData, refs: readonly ReadContext[]): BlazonData {
  const checked = refs.map((ref) => inContext(data, ref));
  const defaults = new Set((data.tokens.modifiers ?? []).map((m) => `${m.name}=${m.default}`));
  const picked = refs.filter((ref) => !defaults.has(contextLabel(ref)));
  if (picked.length === 0) return checked[0]!;
  if (picked.length === 1) return inContext(data, picked[0]!);
  const wanted = new Set(picked.map(contextLabel));
  const combination = (data.tokens.combinations ?? []).find(
    (c) => c.contexts.length === picked.length && c.contexts.every((p) => wanted.has(contextLabel({ modifier: p.modifier, name: p.context }))),
  );
  if (!combination) {
    const declared = (data.tokens.combinations ?? []).map((c) => `"${c.contexts.map((p) => `${p.modifier}=${p.context}`).join(',')}"`);
    throw new LookupError(
      `no combination "${[...wanted].join(',')}": a combination of contexts is compiled only when blazon.json lists its modifiers in "combinations". ${declared.length > 0 ? `The combinations are ${declared.join(', ')}.` : 'This brand declares none.'}`,
    );
  }
  const singles = (data.tokens.contexts ?? []).filter((c) => picked.some((p) => p.modifier === c.modifier && p.name === c.context));
  const merged = new Map(contextItems(data.tokens.items, singles).map((t) => [t.path, t]));
  for (const token of combination.tokens) merged.set(token.path, token);
  const items = [...merged.values()];
  const groupMeta = contextGroups(data.tokens.groupMeta, singles);
  return { ...data, tokens: { ...data.tokens, items, groupMeta, byPath: new Map(items.map((t) => [t.path, t])) } };
}
