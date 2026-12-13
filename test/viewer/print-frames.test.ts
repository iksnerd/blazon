// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { fit, footer, frame, slackOf, LAST_RESORT_ZOOM } from '../../src/viewer/pages/print/frames';

// A slide of the printed book: its frame copies the blocks it was given, and the footer names the brand and the page.
// jsdom does no layout (every height is 0), so what is measured is tested by `print-book*.test.ts` in Chrome.

const block = (text: string, extra: Record<string, string> = {}): HTMLElement => {
  const el = document.createElement('p');
  el.textContent = text;
  for (const [key, value] of Object.entries(extra)) el.dataset[key] = value;
  return el;
};

describe('frame', () => {
  it('holds copies of the blocks, so the originals stay where they were', () => {
    const [a, b] = [block('first'), block('second')];
    const host = document.createElement('div');
    host.append(a, b);
    const slide = frame('content', [a, b]);
    const body = slide.querySelector('[data-print-slide-body]')!;
    expect([...body.children].map((c) => c.textContent)).toEqual(['first', 'second']);
    expect(body.children[0]).not.toBe(a);
    expect(a.parentElement).toBe(host);
  });

  it('marks its kind, and gives only a content slide the prose classes', () => {
    expect(frame('content', [block('x')]).dataset.printSlide).toBe('content');
    expect(frame('content', [block('x')]).querySelector('[data-print-slide-body]')!.className).toBe('blazon-prose');
    const opener = frame('opener', [block('x')]);
    expect(opener.dataset.printSlide).toBe('opener');
    expect(opener.querySelector('[data-print-slide-body]')!.className).toBe('');
  });

  it('marks a slide that may draw its pictures shorter', () => {
    expect(frame('content', [block('x')], undefined, true).dataset.printSqueeze).toBe('');
    expect(frame('content', [block('x')]).dataset.printSqueeze).toBeUndefined();
  });

  it('puts the text of a split slide in a column and the last block, its figure, beside it', () => {
    const body = frame('content', [block('one'), block('two'), block('figure')], 'split').querySelector<HTMLElement>('[data-print-slide-body]')!;
    expect(body.dataset.layout).toBe('split');
    expect(body.children).toHaveLength(2);
    expect([...body.children[0]!.children].map((c) => c.textContent)).toEqual(['one', 'two']);
    expect([...body.children[1]!.children].map((c) => c.textContent)).toEqual(['figure']);
  });

  it('names what a slide continues, with the suffix in its own span, on a content slide only', () => {
    const continued = block('rest of the table', { printContinued: 'Colors' });
    const slide = frame('content', [continued]);
    const label = slide.querySelector('[data-print-continued-label]')!;
    expect([...label.children].map((c) => c.textContent)).toEqual(['Colors', ' (continued)']);
    expect(slide.querySelector('[data-print-slide-body]')!.firstElementChild).toBe(label);
    expect(frame('opener', [continued]).querySelector('[data-print-continued-label]')).toBeNull();
    expect(frame('content', [block('plain')]).querySelector('[data-print-continued-label]')).toBeNull();
  });
});

describe('footer', () => {
  it('holds the brand, then the page number', () => {
    const el = footer('Acme Brand Book', 12);
    expect(el.dataset.printFooter).toBe('');
    expect([...el.children].map((c) => c.textContent)).toEqual(['Acme Brand Book', '12']);
  });
});

describe('slackOf', () => {
  const pictureIn = (attribute: string, minSize?: string) => {
    const wrapper = document.createElement('div');
    wrapper.setAttribute(attribute, '');
    const img = document.createElement('img');
    if (minSize) img.dataset.minSize = minSize;
    wrapper.append(img);
    const host = document.createElement('div');
    host.append(wrapper);
    return { host, img };
  };
  const tall = (img: HTMLElement, height: number) => (img.getBoundingClientRect = () => ({ height }) as DOMRect);

  it('counts the height a framed picture or an asset picture can give up, down to the floor', () => {
    for (const attribute of ['data-frame', 'data-section-asset']) {
      const { host, img } = pictureIn(attribute);
      tall(img, 400);
      expect(slackOf(host, 0.75)).toBe(100);
      expect(slackOf(host, 0.5)).toBe(200);
    }
  });

  it('leaves out a picture that claims a size of its own, and one outside a frame', () => {
    const claimed = pictureIn('data-frame', '48');
    tall(claimed.img, 400);
    expect(slackOf(claimed.host, 0.5)).toBe(0);
    const bare = document.createElement('div');
    const img = document.createElement('img');
    bare.append(img);
    tall(img, 400);
    expect(slackOf(bare, 0.5)).toBe(0);
  });
});

describe('fit', () => {
  it('leaves an opener alone', () => {
    const slide = frame('opener', [block('x')]);
    fit(slide, 0.9);
    expect(slide.querySelector<HTMLElement>('[data-print-slide-body]')!.style.zoom).toBe('');
  });

  it('draws nothing smaller, and clips nothing, when the body has no height to measure', () => {
    const slide = frame('content', [block('x')]);
    fit(slide, 0.9);
    expect(slide.querySelector<HTMLElement>('[data-print-slide-body]')!.style.zoom).toBe('');
    expect(slide.dataset.printClipped).toBeUndefined();
  });

  it('draws a body that is too tall smaller, never below the last-resort floor, and marks one that still overflows', () => {
    const slide = frame('content', [block('x')]);
    const body = slide.querySelector<HTMLElement>('[data-print-slide-body]')!;
    Object.defineProperty(body, 'scrollHeight', { get: () => 100_000, configurable: true });
    fit(slide, 0.9);
    expect(Number(body.style.zoom)).toBe(LAST_RESORT_ZOOM);
    expect(slide.dataset.printClipped).toBe('');
  });
});
