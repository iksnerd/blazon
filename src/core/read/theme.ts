import type { BlazonData } from '../../types/index.js';
import { contextGroups, contextItems } from '../tokens/contexts.js';
import { LookupError } from './lookup.js';

/** The modifier `--theme` names a context of. */
export const THEME_MODIFIER = 'theme';

/** One context of one resolver modifier, such as `surface=landing`. blazon reads one at a time and never a combination. */
export interface ReadContext {
  modifier: string;
  name: string;
}

/** What a read takes to name a context: a bare string is a context of the `theme` modifier, as `--theme` and `theme` always were. */
export type ContextRef = string | ReadContext;

const contextOf = (ref: ContextRef): ReadContext => (typeof ref === 'string' ? { modifier: THEME_MODIFIER, name: ref } : ref);

/** `modifier=name`, the form `--context` and the `context` argument take and the answers give. */
export const contextLabel = (ref: ContextRef): string => {
  const { modifier, name } = contextOf(ref);
  return `${modifier}=${name}`;
};

/** How a message names the context: `theme "dark"` for a theme, `context "surface=landing"` for any other. */
export const contextPhrase = (ref: ContextRef): string => {
  const { modifier, name } = contextOf(ref);
  return modifier === THEME_MODIFIER ? `theme "${name}"` : `context "${contextLabel(ref)}"`;
};

/** The fields an answer carries for the context it was resolved in: `context` always, and `theme` too when the context is one of the theme modifier. */
export function contextFields(ref: ContextRef): { theme?: string; context: string } {
  const { modifier, name } = contextOf(ref);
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
  const { modifier: modifierName, name } = contextOf(ref);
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
