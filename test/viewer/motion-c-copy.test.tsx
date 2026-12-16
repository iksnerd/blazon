// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { copy } from '../../src/viewer/lib/copy';

// The ring and the check that answer a copy by pointer. A key press or a script click gets the toast only.

interface FakeAnimation {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  cancel: ReturnType<typeof vi.fn>;
  onfinish: (() => void) | null;
}
let animations: FakeAnimation[] = [];

beforeEach(() => {
  animations = [];
  Object.assign(navigator, { clipboard: { writeText: vi.fn(() => Promise.resolve()) } });
  Element.prototype.animate = function (keyframes: Keyframe[] | PropertyIndexedKeyframes | null, options?: number | KeyframeAnimationOptions) {
    const animation: FakeAnimation = { keyframes: keyframes as Keyframe[], options: options as KeyframeAnimationOptions, cancel: vi.fn(), onfinish: null };
    animations.push(animation);
    return animation as unknown as Animation;
  };
  Element.prototype.getBoundingClientRect = () => ({ left: 10, top: 20, width: 100, height: 60, right: 110, bottom: 80, x: 10, y: 20, toJSON: () => ({}) });
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  document.querySelectorAll('[data-copy-feedback]').forEach((overlay) => overlay.remove());
  vi.restoreAllMocks();
});

const overlays = () => document.querySelectorAll('[data-copy-feedback]');

function renderTile() {
  const view = render(
    <button type="button" data-token="color.primary" onClick={() => copy('var(--primary)')}>
      Primary
    </button>,
  );
  return view.getByRole('button');
}

describe('copy feedback', () => {
  it('rings the token and pops a check on a pointer click', () => {
    fireEvent.click(renderTile(), { detail: 1 });
    expect(overlays()).toHaveLength(1);
    expect(animations).toHaveLength(2);
    const [ring, check] = animations as [FakeAnimation, FakeAnimation];
    expect(ring.options.duration).toBe(450);
    expect(ring.keyframes).toEqual([
      { opacity: 0.5, transform: 'scale(1)' },
      { opacity: 0, transform: 'scale(1.12)' },
    ]);
    expect(check.keyframes[0]).toMatchObject({ transform: 'scale(0.6)', opacity: 0 });
    expect(check.options.duration).toBeGreaterThan(1000);
  });

  it('draws nothing for a copy started from the keyboard, which clicks with a detail of 0', () => {
    fireEvent.click(renderTile(), { detail: 0 });
    expect(overlays()).toHaveLength(0);
    expect(animations).toHaveLength(0);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('var(--primary)');
  });

  it('does not reuse an earlier pointer click for a later keyboard copy', () => {
    const tile = renderTile();
    fireEvent.click(tile, { detail: 1 });
    fireEvent.click(tile, { detail: 0 });
    expect(animations).toHaveLength(2);
  });

  it('cancels the feedback of the click before when clicked again at once', () => {
    const tile = renderTile();
    fireEvent.click(tile, { detail: 1 });
    const first = [...animations];
    fireEvent.click(tile, { detail: 1 });
    expect(first.every((animation) => animation.cancel.mock.calls.length === 1)).toBe(true);
    expect(overlays()).toHaveLength(1);
    expect(animations).toHaveLength(4);
  });

  it('removes its overlay when the last animation finishes', () => {
    fireEvent.click(renderTile(), { detail: 1 });
    animations.at(-1)!.onfinish!();
    expect(overlays()).toHaveLength(0);
  });

  it('is a short flash of the ring and no check for a reader who asked for less motion', () => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
    fireEvent.click(renderTile(), { detail: 1 });
    expect(animations).toHaveLength(1);
    expect(animations[0]!.options.duration).toBe(200);
    expect(animations[0]!.keyframes).toEqual([{ opacity: 0.5 }, { opacity: 0 }]);
  });

  it('still shows the answer when the browser refuses the clipboard, and throws nothing', async () => {
    Object.assign(navigator, { clipboard: { writeText: vi.fn(() => Promise.reject(new Error('denied'))) } });
    expect(() => fireEvent.click(renderTile(), { detail: 1 })).not.toThrow();
    expect(overlays()).toHaveLength(1);
    await Promise.resolve();
  });

  it('draws nothing for a token that left the page before the copy ran', () => {
    const tile = renderTile();
    const view = tile.parentElement!;
    fireEvent.click(tile, { detail: 1, bubbles: true });
    cleanup();
    expect(view.isConnected).toBe(false);
    expect(() => copy('x')).not.toThrow();
  });
});
