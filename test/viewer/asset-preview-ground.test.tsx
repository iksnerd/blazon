// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { acmeProject } from '../support/acme-reference';
import { cleanup, screen, within } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { Asset, BlazonData } from '../../src/types/index.js';
import { openViewerAt } from '../support/open-viewer';

// An asset page draws each file on the ground its sidecar says it is made for, so a graphite wordmark never sits on a graphite tile.

let base: BlazonData;

beforeAll(async () => {
  const root = acmeProject();
  base = await compileBlazonData(await loadConfig(root), root);
});

afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

describe('asset previews', () => {
  it('sit on the ground each asset declares, and on the neutral tile when it declares none', () => {
    const [first] = base.assets.logos;
    const logo = (name: string, background?: 'light' | 'dark'): Asset => ({ ...first!, name, filePath: `assets/logos/${name}.svg`, meta: background ? { background } : undefined });
    openViewerAt('#assets/logos', { ...base, assets: { ...base.assets, logos: [logo('for-light', 'light'), logo('for-dark', 'dark'), logo('for-either')] } });
    const ground = (name: string) => within(screen.getByRole('main')).getByAltText(name).parentElement!.getAttribute('data-ground');
    expect(ground('for-light')).toBe('light');
    expect(ground('for-dark')).toBe('dark');
    expect(ground('for-either')).toBeNull();
  });
});
