// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { injectBlazonData, withBrandHead } from '../../src/server/data-script.js';
import type { BlazonData } from '../../src/types/index.js';

const VIEWER_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <title>Brand Book</title>
  </head>
  <body><div id="root"></div></body>
</html>`;

function dataWith(description: string): BlazonData {
  return { title: 'Acme', description } as BlazonData;
}

/** What the viewer does in the browser: parse the page, then read the JSON script. */
function readBack(html: string): { data: BlazonData; scripts: number } {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const script = doc.getElementById('blazon-data');
  return { data: JSON.parse(script?.textContent ?? 'null'), scripts: doc.querySelectorAll('script').length };
}

describe('injectBlazonData', () => {
  it('puts the brand book data where the viewer reads it', () => {
    const { data } = readBack(injectBlazonData(VIEWER_HTML, dataWith('Plain text')));
    expect(data).toEqual({ title: 'Acme', description: 'Plain text' });
  });

  it('keeps markup in brand content from closing the script early', () => {
    const hostile = '</script><script>alert(1)</script><!-- & "quotes"';
    const { data, scripts } = readBack(injectBlazonData(VIEWER_HTML, dataWith(hostile)));
    expect(data.description).toBe(hostile);
    expect(scripts).toBe(1);
  });

  const docOf = (html: string) => new DOMParser().parseFromString(html, 'text/html');
  const meta = (doc: Document, selector: string) => doc.querySelector(selector)?.getAttribute('content');

  it("sets the page title to the brand's own, where a browser tab, a link preview and a search result read it before any script runs", () => {
    const doc = docOf(injectBlazonData(VIEWER_HTML, { title: 'Acme Brand Book', description: 'How Acme looks' } as BlazonData));
    expect(doc.title).toBe('Acme Brand Book');
    expect(doc.querySelectorAll('title')).toHaveLength(1);
    expect(meta(doc, 'meta[name="description"]')).toBe('How Acme looks');
    expect(meta(doc, 'meta[property="og:title"]')).toBe('Acme Brand Book');
    expect(meta(doc, 'meta[property="og:description"]')).toBe('How Acme looks');
  });

  it('writes no description tag for a brand with no description, and still names the page', () => {
    const doc = docOf(injectBlazonData(VIEWER_HTML, { title: 'Acme' } as BlazonData));
    expect(doc.title).toBe('Acme');
    expect(doc.querySelector('meta[name="description"]')).toBeNull();
    expect(doc.querySelector('meta[property="og:description"]')).toBeNull();
    expect(meta(doc, 'meta[property="og:title"]')).toBe('Acme');
  });

  it('keeps markup in a title or description inside its tag', () => {
    const hostile = '</title><script>alert(1)</script>"><img src=x onerror=alert(1)> & <b>';
    const doc = docOf(injectBlazonData(VIEWER_HTML, { title: hostile, description: hostile } as BlazonData));
    expect(doc.title).toBe(hostile);
    expect(meta(doc, 'meta[name="description"]')).toBe(hostile);
    expect(meta(doc, 'meta[property="og:title"]')).toBe(hostile);
    expect(doc.querySelectorAll('script')).toHaveLength(1);
    expect(doc.querySelector('img')).toBeNull();
  });

  it('writes the canonical link and the preview tags from site.url and site.image, as absolute addresses', () => {
    const page = withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand', site: { url: 'https://brand.acme.example', image: 'logos/share card.png' } });
    expect(page).toContain('<link rel="canonical" href="https://brand.acme.example/" />');
    expect(page).toContain('<meta property="og:url" content="https://brand.acme.example/" />');
    expect(page).toContain('<meta property="og:image" content="https://brand.acme.example/brand-assets/logos/share%20card.png" />');
    expect(page).toContain('<meta name="twitter:image" content="https://brand.acme.example/brand-assets/logos/share%20card.png" />');
    expect(page).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it('links the brand fonts in the HTML, with a preconnect for Google Fonts, so the first paint has them', () => {
    const url = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;800&display=swap';
    const page = withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand', fonts: [url] });
    const doc = new DOMParser().parseFromString(page, 'text/html');
    expect(doc.querySelector('link[data-blazon-font]')?.getAttribute('href')).toBe(url);
    expect(doc.querySelector('link[rel="stylesheet"][data-blazon-font]')).not.toBeNull();
    expect(doc.querySelector('link[rel="preconnect"][href="https://fonts.googleapis.com"]')).not.toBeNull();
    const gstatic = doc.querySelector('link[rel="preconnect"][href="https://fonts.gstatic.com"]');
    expect(gstatic?.hasAttribute('crossorigin')).toBe(true);
  });

  it('links a font stylesheet from another host without a Google preconnect, and adds no font tags for a brand without fonts', () => {
    const own = withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand', fonts: ['https://fonts.acme.example/brand.css'] });
    expect(own).toContain('href="https://fonts.acme.example/brand.css"');
    expect(own).not.toContain('preconnect');
    const none = withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand', fonts: [] });
    expect(none).not.toMatch(/data-blazon-font|preconnect/);
  });

  it('leaves an embedded font (a data: stylesheet) to the viewer, so the page does not carry the font twice', () => {
    const url = 'https://fonts.googleapis.com/css2?family=Inter&display=swap';
    const page = withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand', fonts: [url, 'data:text/css;base64,QUJD'] });
    const doc = new DOMParser().parseFromString(page, 'text/html');
    expect([...doc.querySelectorAll('link[data-blazon-font]')].map((l) => l.getAttribute('href'))).toEqual([url]);
    expect(page).not.toContain('data:text/css');
  });

  it('escapes a font address so it cannot end the attribute', () => {
    const page = withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand', fonts: ['https://fonts.acme.example/a.css?x="><script>'] });
    const doc = new DOMParser().parseFromString(page, 'text/html');
    expect(doc.querySelectorAll('script')).toHaveLength(0);
    expect(doc.querySelector('link[data-blazon-font]')?.getAttribute('href')).toBe('https://fonts.acme.example/a.css?x="><script>');
  });

  it('injectBlazonData carries the font links too', () => {
    const url = 'https://fonts.googleapis.com/css2?family=Inter&display=swap';
    const doc = new DOMParser().parseFromString(injectBlazonData(VIEWER_HTML, { title: 'Acme', description: 'x', fonts: [url] } as BlazonData), 'text/html');
    expect(doc.querySelector('link[data-blazon-font]')?.getAttribute('href')).toBe(url);
  });

  it('asks for the small card when there is no image, and for no site tags without site.url', () => {
    expect(withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand', site: { url: 'https://brand.acme.example' } })).toContain(
      '<meta name="twitter:card" content="summary" />',
    );
    const bare = withBrandHead('<html><head></head></html>', { title: 'Acme', description: 'Brand' });
    expect(bare).not.toMatch(/canonical|og:image|og:url|twitter:/);
  });

  it('adds a title to a page that has none', () => {
    const doc = docOf(injectBlazonData('<html><head></head><body></body></html>', { title: 'Acme' } as BlazonData));
    expect(doc.title).toBe('Acme');
  });

  it('refuses a viewer page with no head', () => {
    expect(() => injectBlazonData('<div id="root"></div>', dataWith('x'))).toThrow(/no <\/head>/);
  });
});
