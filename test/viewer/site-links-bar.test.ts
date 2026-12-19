import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Browser, Page } from 'playwright-core';
import { closeBrowser, launchBrowser } from '../support/chrome';
import { starterProject } from '../support/init-project';
import { blazon, output } from '../support/plugin-reference';

// A layout the jsdom tests cannot see: with a `siteLinks` entry, the top bar of the web book must not draw its parts over each other at any
// width, and the link must be reachable at each. In 0.16.7 the links stood in the bar from 768px, where the breadcrumb, the search box and
// the context tabs left no room, and they overlapped from 768px to about 1000px. This sweeps the widths in a real Chrome over a static build.

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CHROME = process.env.BLAZON_CHROME || (fs.existsSync(MAC_CHROME) ? MAC_CHROME : '');
// No browser skips the test and says so; a machine that has one sets BLAZON_REQUIRE_CHROME=1 to make that a failure
if (!CHROME) {
  if (process.env.BLAZON_REQUIRE_CHROME) throw new Error('BLAZON_REQUIRE_CHROME is set, and there is no Chrome to draw with');
  console.warn('site-links-bar.test: skipped, no Chrome to draw with (set BLAZON_CHROME)');
}

const WIDTHS = [768, 800, 900, 1000, 1023, 1024, 1100, 1279, 1280, 1440];
const XL = 1280;
const PAGES = ['#doc/principles', '#tokens/typography'];

let browser: Browser | undefined;
let page: Page;
let server: http.Server;
let origin = '';

/** A static server over a built site, with no caching so a rebuilt bundle is never read from an old copy. */
function serve(dir: string): Promise<http.Server> {
  const types: Record<string, string> = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.woff2': 'font/woff2',
  };
  const instance = http.createServer((req, res) => {
    const file = path.join(dir, decodeURIComponent((req.url ?? '/').split('?')[0]!).replace(/\/$/, '/index.html'));
    if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => instance.listen(0, '127.0.0.1', () => resolve(instance)));
}

beforeAll(async () => {
  if (!CHROME) return;
  const root = await starterProject();
  const config = path.join(root, 'blazon.json');
  const brand = JSON.parse(fs.readFileSync(config, 'utf-8')) as Record<string, unknown>;
  fs.writeFileSync(config, `${JSON.stringify({ ...brand, siteLinks: [{ label: 'Downloads', href: '/downloads/' }] }, null, 2)}\n`);
  const build = blazon(root, 'build', '--no-plugins');
  expect(build.status, output(build)).toBe(0);
  server = await serve(path.join(root, 'dist/site'));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  browser = await launchBrowser(CHROME);
  page = await browser.newPage();
}, 300_000);

afterAll(async () => {
  await closeBrowser(browser);
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
});

/** The boxes of what the top bar draws, left to right, and whether the page scrolls sideways. */
async function barAt(width: number, hash: string) {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`${origin}/${hash}`);
  await page.waitForSelector('header');
  // Wait for what this width draws, not for a timer: the link is in the bar from XL, in the sidebar footer from 1024px, and below that
  // the sheet is closed and the header's own parts are all there is
  await page.waitForFunction(
    ({ width, xl }) => {
      const shown = (el: Element | null) => !!el && el.getClientRects().length > 0;
      const header = document.querySelector('header');
      if (!header) return false;
      if (width >= xl) return shown(header.querySelector('nav[aria-label="Site links"] a'));
      if (width >= 1024) return shown(document.querySelector('[data-slot="sidebar-footer"] nav[aria-label="Site links"] a'));
      return [...header.children].some((el) => el.tagName !== 'SPAN' && shown(el));
    },
    { width, xl: XL },
  );
  // The layout has settled when two frames in a row give the page the same width
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = -1;
        const tick = () => {
          const now = document.documentElement.scrollWidth;
          if (now === last) resolve();
          else {
            last = now;
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      }),
  );
  return page.evaluate(() => {
    const header = document.querySelector('header')!;
    const box = (el: Element) => {
      const r = el.getBoundingClientRect();
      return { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width) };
    };
    // The header's own children, and those of its right group (the last child that is not the decorative rule)
    const kids = [...header.children].filter((el) => el.tagName !== 'SPAN');
    const right = kids.at(-1)!;
    const parts = [...kids.slice(0, -1), ...right.children]
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => ({ name: el.getAttribute('aria-label') ?? el.tagName, ...box(el) }));
    const barLink = header.querySelector('nav[aria-label="Site links"] a');
    const footerLink = document.querySelector('[data-slot="sidebar-footer"] nav[aria-label="Site links"] a');
    return {
      parts: parts.filter((p) => p.width > 0),
      barLink: barLink && barLink.getClientRects().length > 0 ? box(barLink) : null,
      footerLink: footerLink && footerLink.getClientRects().length > 0 ? box(footerLink) : null,
      overflows: document.documentElement.scrollWidth > window.innerWidth,
      // What pushes the page wide, for the message: the widest element whose right edge is past the window
      culprit: (() => {
        const spills = (el: Element) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX === 'visible';
        const deepest = [...document.querySelectorAll('body *')].find((el) => spills(el) && ![...el.children].some(spills));
        return deepest
          ? `${deepest.tagName.toLowerCase()}.${String(deepest.className).slice(0, 80)} holds ${deepest.scrollWidth}px in ${deepest.clientWidth}px: "${(deepest.textContent ?? '').trim().slice(0, 40)}"`
          : '';
      })(),
    };
  });
}

describe.skipIf(!CHROME)('the top bar with a site link', () => {
  for (const hash of PAGES) {
    it(`draws nothing over anything else at any width, on ${hash}`, async () => {
      for (const width of WIDTHS) {
        const bar = await barAt(width, hash);
        expect(bar.overflows, `the page scrolls sideways at ${width}px: ${bar.culprit}`).toBe(false);
        const sorted = [...bar.parts].sort((a, b) => a.left - b.left);
        for (let i = 1; i < sorted.length; i++) {
          // One pixel for rounding: neighbours may touch, they must not overlap
          expect(
            sorted[i - 1]!.right <= sorted[i]!.left + 1,
            `${sorted[i - 1]!.name} (right edge ${sorted[i - 1]!.right}) overlaps ${sorted[i]!.name} (left edge ${sorted[i]!.left}) at ${width}px`,
          ).toBe(true);
        }
        expect(sorted.at(-1)!.right, `a part of the bar is cut off at ${width}px`).toBeLessThanOrEqual(width);
      }
    }, 120_000);
  }

  it('shows the link in the bar from 1280px, and in the sidebar below that', async () => {
    for (const width of WIDTHS) {
      const bar = await barAt(width, PAGES[0]!);
      if (width >= XL) {
        expect(bar.barLink, `no link in the bar at ${width}px`).not.toBeNull();
        expect(bar.footerLink, `the link is in the bar and in the sidebar at ${width}px`).toBeNull();
      } else {
        expect(bar.barLink, `the link crowds the bar at ${width}px`).toBeNull();
        // The sidebar stands beside the page from 1024px; below that it is the menu sheet, which is not drawn until it is opened
        if (width >= 1024) expect(bar.footerLink, `no link in the sidebar at ${width}px`).not.toBeNull();
      }
    }
  }, 120_000);

  it('lists the link in the sheet the sidebar toggle opens below 1024px', async () => {
    await barAt(800, PAGES[0]!);
    await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
    await page.waitForSelector('[data-slot="sidebar-footer"] nav[aria-label="Site links"] a', { state: 'visible' });
    expect(await page.locator('[data-slot="sidebar-footer"] nav[aria-label="Site links"] a').innerText()).toContain('Downloads');
    // Close the sheet: it holds the keyboard focus, and the next test starts on this same page
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-slot="sheet-content"]', { state: 'detached' });
  }, 60_000);

  it('has a skip link as the first keyboard stop, which moves focus to the page without changing the route', async () => {
    await barAt(1280, PAGES[0]!);
    // A reader's first Tab comes on a fresh load: a reload drops the point the earlier tests left Chrome's focus navigation at (the sidebar toggle)
    await page.reload();
    await page.waitForSelector('header');
    // Under load the first Tab can land before the page owns the keyboard focus, so start from a blurred page and try again until the first stop is the skip link.
    await vi.waitFor(
      async () => {
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Skip to content');
      },
      { timeout: 10_000, interval: 250 },
    );
    const hash = await page.evaluate(() => location.hash);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('MAIN');
    expect(await page.evaluate(() => location.hash)).toBe(hash);
  }, 60_000);
});
