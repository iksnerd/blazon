// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { headingTarget, linkDocPages } from '../../src/viewer/lib/doc-links';
import type { BlazonData } from '../../src/types/index.js';

const data = { docs: [{ slug: 'color' }, { slug: 'form' }] } as unknown as BlazonData;

describe('linkDocPages', () => {
  it('turns a link to a page file into the page route, whatever its order number', () => {
    expect(linkDocPages('<a href="03-color.md">color</a> <a href="form.md">form</a>', data)).toBe('<a href="#doc/color">color</a> <a href="#doc/form">form</a>');
  });

  it('drops a fragment after the file name, which the router cannot carry', () => {
    expect(linkDocPages('<a href="./03-color.md#shades">x</a>', data)).toBe('<a href="#doc/color">x</a>');
  });

  it('leaves a link to a file that is no page, and every other link, as written', () => {
    const html = '<a href="99-missing.md">a</a> <a href="https://acme.example/x.md">b</a> <a href="#doc/color">c</a> <a href="notes.txt">d</a>';
    expect(linkDocPages(html, data)).toBe(html);
  });
});

describe('headingTarget', () => {
  it('finds the heading a hash names, and never a route of the book', () => {
    document.body.innerHTML = '<h2 id="the-logo-on-the-web">Logo</h2><div id="doc"></div>';
    expect(headingTarget('#the-logo-on-the-web')?.tagName).toBe('H2');
    document.body.insertAdjacentHTML('beforeend', '<section id="section-rhythm"></section>');
    expect(headingTarget('#rhythm')?.id).toBe('section-rhythm');
    expect(headingTarget('#doc/color')).toBeNull();
    expect(headingTarget('#nothing-here')).toBeNull();
    expect(headingTarget('#')).toBeNull();
    expect(headingTarget(null)).toBeNull();
  });
});
