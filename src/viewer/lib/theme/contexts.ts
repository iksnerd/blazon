import { useMemo, useState } from 'react';
import type { BlazonData } from '../../../types/index.js';
import { contextGroups, contextItems } from '../../../core/tokens/contexts.js';
import { contextTheme, modeModifier } from '../../../core/theme-variables';
import type { Mode } from '@/lib/theme/theme';

export { modeModifier };

/** Chosen context per modifier; a modifier not listed shows its default. */
export type SelectedContexts = Record<string, string>;

const CONTEXT_KEY = 'blazon-contexts';

function readSelected(): SelectedContexts {
  try {
    const saved = JSON.parse(localStorage.getItem(CONTEXT_KEY) ?? '{}');
    return typeof saved === 'object' && saved !== null ? saved : {};
  } catch {
    return {};
  }
}

/** The reader's chosen contexts, remembered per viewer. Choosing a modifier's default forgets it. */
export function useSelectedContexts(data: BlazonData): [SelectedContexts, (modifier: string, context: string) => void] {
  const [selected, setSelected] = useState(readSelected);

  const select = (modifier: string, context: string) => {
    const isDefault = context === data.tokens.modifiers?.find((m) => m.name === modifier)?.default;
    setSelected((prev) => {
      const next = { ...prev };
      if (isDefault) delete next[modifier];
      else next[modifier] = context;
      try {
        localStorage.setItem(CONTEXT_KEY, JSON.stringify(next));
      } catch {
        // Storage can be unavailable; the choice still applies until reload.
      }
      return next;
    });
  };

  // A modifier with no picker shows its default: a choice saved before it was hidden could not be changed back
  const hidden = data.viewer?.hiddenPickers;
  const shown = useMemo(() => Object.fromEntries(Object.entries(selected).filter(([modifier]) => !hidden?.includes(modifier))), [selected, hidden]);

  return [shown, select];
}

/** The chosen contexts with the mode's context in place of any chosen for the mode's modifier. */
export function withMode(data: BlazonData, selected: SelectedContexts, mode: Mode): SelectedContexts {
  const modifier = modeModifier(data);
  return modifier ? { ...selected, [modifier]: mode } : selected;
}

/** The context shown for a modifier: the chosen one if the data still has it, otherwise the default. */
export function contextFor(data: BlazonData, modifier: string, selected: SelectedContexts): string | undefined {
  const m = data.tokens.modifiers?.find((x) => x.name === modifier);
  if (!m) return undefined;
  const chosen = selected[modifier];
  return chosen && m.contexts.includes(chosen) ? chosen : m.default;
}

/**
 * The brand book as the chosen contexts resolve it: each context's changed tokens replace the defaults,
 * a theme role whose token changed takes the new value, and only the findings that apply in what is on
 * screen remain (for review flags).
 */
export function effectiveData(data: BlazonData, selected: SelectedContexts): BlazonData {
  const active = (data.tokens.contexts ?? []).filter((c) => selected[c.modifier] === c.context);
  if (active.length === 0) return { ...data, findings: data.findings.filter((f) => !f.context) };

  const shown = new Set(active.map((c) => `${c.modifier}=${c.context}`));
  // theme.css writes a declared combination's block after the single contexts' and more specific than them: its tokens win whole
  const together = new Map(
    (data.tokens.combinations ?? [])
      .filter((combination) => combination.contexts.every((c) => shown.has(`${c.modifier}=${c.context}`)))
      .sort((a, b) => a.contexts.length - b.contexts.length)
      .flatMap((combination) => combination.tokens.map((token) => [token.path, token] as const)),
  );
  const items = contextItems(data.tokens.items, active).map((token) => together.get(token.path) ?? token);
  // The book dresses in the context too: Japanese body text in the brand's Japanese face. From the tokens as they are shown, so the
  // theme and the token pages agree when several contexts are chosen
  const theme = contextTheme(data.theme, data.themeTokens, data.tokens.items, items);
  return {
    ...data,
    theme,
    tokens: { ...data.tokens, items, groupMeta: contextGroups(data.tokens.groupMeta, active) },
    // A finding of a combination names its contexts comma-joined, and applies only when all of them are chosen
    findings: data.findings.filter((f) => !f.context || f.context.split(',').every((part) => shown.has(part))),
  };
}
