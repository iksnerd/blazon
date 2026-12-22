import { render, type RenderResult } from '@testing-library/react';
import { injectBlazonData } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';
import { App } from '../../src/viewer/App';

/** A page holding only the brand's data script, as the server writes it. */
export const viewerHtml = (data: BlazonData): string => injectBlazonData('<html><head></head><body></body></html>', data);

export function setViewerHead(html: string): void {
  document.head.innerHTML = new DOMParser().parseFromString(html, 'text/html').head.innerHTML;
}

/** The viewer for `data`, opened at `hash`. */
export function openViewerAt(hash: string, data: BlazonData): RenderResult {
  setViewerHead(viewerHtml(data));
  window.location.hash = hash;
  return render(<App />);
}
