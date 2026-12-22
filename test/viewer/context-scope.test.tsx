// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, screen } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import type { BlazonData } from '../../src/types/index.js';
import { surfaceProject } from '../support/surface-project';
import { openViewerAt } from '../support/open-viewer';

// Pages and assets scoped to a resolver context show only while the context picker shows it, navigation included.

const svg = (fill: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="${fill}"/></svg>`;

let data: BlazonData;
beforeAll(async () => {
  const root = surfaceProject();
  const write = (file: string, content: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  };
  write('blazon.json', JSON.stringify({ logo: './assets/logos/mark.svg' }));
  write('assets/logos/mark.svg', svg('#000'));
  write('assets/logos/mark.json', JSON.stringify({ background: 'light' }));
  write('assets/logos/web.svg', svg('#123456'));
  write('assets/logos/web.json', JSON.stringify({ background: 'light', context: 'surface=landing' }));
  write('assets/screens/home.svg', svg('#f00'));
  write('assets/screens/home.json', JSON.stringify({ context: 'surface=landing' }));
  write('docs/01-intro.md', '---\ntitle: Intro\n---\n\n<!-- blazon:assets logos web -->\n\n<!-- blazon:assets screens -->\n\n<!-- blazon:logo-misuse logos/web -->\n');
  write('docs/02-landing.md', '---\ntitle: Landing page\ncontext: surface=landing\n---\n\nText\n');
  data = await compileBlazonData(await loadConfig(root), root);
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

function open(hash: string, contexts: Record<string, string> = {}) {
  localStorage.setItem('blazon-contexts', JSON.stringify(contexts));
  openViewerAt(hash, data);
}
const link = (hash: string) => document.querySelector(`a[href="${hash}"]`);
const logo = () => document.querySelector<HTMLImageElement>('header a[aria-label="Home"] img')!.getAttribute('src')!;

describe('a page scoped to a context', () => {
  it('is in the sidebar only while that context is chosen', () => {
    open('#doc/intro');
    expect(link('#doc/landing')).toBeNull();
    expect(link('#assets/screens')).toBeNull();
    cleanup();
    open('#doc/intro', { surface: 'landing' });
    expect(link('#doc/landing')).not.toBeNull();
    expect(link('#assets/screens')).not.toBeNull();
  });

  it('is not found at its address outside its context', () => {
    open('#doc/landing');
    expect(screen.getByRole('heading', { name: '404' })).toBeTruthy();
  });
});

describe('an asset scoped to a context', () => {
  it('leaves no figure and no error on a page that names it', () => {
    open('#doc/intro');
    expect(document.querySelector('[data-asset="logos/web"]')).toBeNull();
    expect(document.querySelector('[data-asset="screens/home"]')).toBeNull();
    expect(document.querySelector('main')!.textContent).not.toContain('No asset at');
  });

  it('is drawn in its context', () => {
    open('#doc/intro', { surface: 'landing' });
    expect(document.querySelector('[data-asset="logos/web"]')).not.toBeNull();
    expect(document.querySelector('[data-asset="screens/home"]')).not.toBeNull();
  });
});

describe('a logo scoped to the chosen context', () => {
  it('replaces the configured logo made for the same background', () => {
    open('');
    expect(decodeURIComponent(logo())).not.toContain('#123456');
    cleanup();
    open('', { surface: 'landing' });
    expect(decodeURIComponent(logo())).toContain('#123456');
  });
});
