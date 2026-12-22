import { useEffect, useState } from 'react';
import type { BlazonData } from '../../../types/index.js';
import { MODE_KEY, modeModifier, themeVariables, type ThemeVariables } from '../../../core/theme-variables';

function setOrRemove(root: HTMLElement, cssVar: string, value: string | undefined): void {
  if (value) root.style.setProperty(cssVar, value);
  else root.style.removeProperty(cssVar);
}

/** `:root:root` outranks index.css's defaults, and a role the brand gave and the palette kept stays on <html>, over both. */
function writePalette({ palette, darkAccentUi }: ThemeVariables): void {
  const declarations = Object.entries(palette).map(([cssVar, value]) => `${cssVar}: ${value};`);
  let sheet = document.querySelector('style[data-blazon-palette]');
  if (!sheet) {
    sheet = document.head.appendChild(document.createElement('style'));
    sheet.setAttribute('data-blazon-palette', '');
  }
  const dark = darkAccentUi ? `\n:root.dark { --blazon-accent-ui: ${darkAccentUi}; }` : '';
  sheet.textContent = `:root:root { ${declarations.join(' ')} }${dark}`;
}

export function applyTheme(data: BlazonData): void {
  const root = document.documentElement;
  const variables = themeVariables(data.theme, modeModifier(data) !== undefined);
  // The first paint stood in for this until now; left in place, a variable cleared here would still take its value
  document.querySelector('style[data-blazon-first-paint]')?.remove();
  for (const [cssVar, value] of Object.entries(variables.root)) setOrRemove(root, cssVar, value);
  writePalette(variables);
  root.toggleAttribute('data-dark-first', variables.isDarkFirst);

  // The built page already links the brand's fonts in its HTML: keep those links, so the stylesheets are not fetched again, and touch
  // only the ones a change of fonts adds or drops (a resolver context, the dev server's reload).
  const wanted = new Set(data.fonts);
  const have = new Set<string>();
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[data-blazon-font]')) {
    const href = link.getAttribute('href') ?? '';
    if (wanted.has(href) && !have.has(href)) have.add(href);
    else link.remove();
  }
  for (const href of data.fonts) {
    if (have.has(href)) continue;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset.blazonFont = '';
    document.head.appendChild(link);
  }
  document.title = data.title;
}

export type Mode = 'light' | 'dark';

function readMode(): Mode {
  try {
    const stored = localStorage.getItem(MODE_KEY);
    if (stored) return stored === 'dark' ? 'dark' : 'light';
  } catch {
    // Storage can be refused; the system's preference decides.
  }
  // jsdom and old engines have no matchMedia
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Light or dark. A stored choice wins; before one is made the system's preference decides, and only a choice is stored. Dark is the brand's inverse pair. */
export function useMode(): [Mode, (mode: Mode) => void] {
  const [mode, setMode] = useState(readMode);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }, [mode]);

  const chooseMode = (chosen: Mode) => {
    // Written here as well as by the effect: a view transition takes its new snapshot right after the callback that calls this, so the
    // class must already be on the page
    document.documentElement.classList.toggle('dark', chosen === 'dark');
    setMode(chosen);
    try {
      localStorage.setItem(MODE_KEY, chosen);
    } catch {
      // Private windows can refuse storage; the mode still applies for this visit.
    }
  };

  return [mode, chooseMode];
}
