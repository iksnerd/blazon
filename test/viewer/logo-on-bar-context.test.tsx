// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { loadConfig } from '../../src/core/config/index.js';
import { compileBlazonData } from '../../src/core/index.js';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';
import { surfaceProject } from '../support/surface-project';

// The top bar logo follows the background the reader sees. In this brand `surface=landing` loads a near-black paper and light ink while the theme stays light.

let data: BlazonData;
beforeAll(async () => {
  const root = surfaceProject();
  fs.writeFileSync(path.join(root, 'logo-dark.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#fff"/></svg>');
  fs.writeFileSync(path.join(root, 'tokens/landing.json'), JSON.stringify({ color: { ink: { $value: '#eeeeee' }, paper: { $value: '#1a1a1a' } } }));
  fs.writeFileSync(
    path.join(root, 'blazon.json'),
    JSON.stringify({ logo: { onLight: './logo.svg', onDark: './logo-dark.svg' }, theme: { background: 'color.paper', text: 'color.ink' } }),
  );
  data = await compileBlazonData(await loadConfig(root), root);
});
afterEach(() => {
  cleanup();
  document.head.innerHTML = '';
  localStorage.clear();
});

function topBarLogo(contexts: Record<string, string>) {
  localStorage.setItem('blazon-contexts', JSON.stringify(contexts));
  document.head.innerHTML = new DOMParser().parseFromString(injectBlazonData('<html><head></head><body></body></html>', data), 'text/html').head.innerHTML;
  window.location.hash = '';
  render(<App />);
  return document.querySelector<HTMLImageElement>('header a[aria-label="Home"] img')!.getAttribute('src');
}

describe('the top bar logo in a brand with a surface modifier', () => {
  it('starts from two logo variants', () => {
    expect(data.logo!.onLight).not.toBe(data.logo!.onDark);
  });

  it('is the onLight logo on the default light paper', () => {
    expect(topBarLogo({})).toBe(data.logo!.onLight);
  });

  it('is the onDark logo when surface=landing darkens the paper and the theme stays light', () => {
    expect(topBarLogo({ surface: 'landing' })).toBe(data.logo!.onDark);
  });
});
