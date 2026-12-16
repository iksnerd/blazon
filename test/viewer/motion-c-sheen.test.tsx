// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { followPointer } from '../../src/viewer/lib/sheen';

// The sheen follows the pointer over one tile: one write per frame, on that tile alone.

function tile(left = 10, top = 20): HTMLElement {
  const element = document.createElement('button');
  element.getBoundingClientRect = () => ({ left, top, width: 200, height: 100, right: left + 200, bottom: top + 100, x: left, y: top, toJSON: () => ({}) });
  return element;
}

function frames() {
  const queue: Array<() => void> = [];
  return { request: (callback: () => void) => queue.push(callback), flush: () => queue.splice(0).forEach((callback) => callback()), queue };
}

describe('followPointer', () => {
  it('writes the place inside the tile, in the next frame and not before', () => {
    const el = tile();
    const { request, flush } = frames();
    followPointer({ currentTarget: el, clientX: 60, clientY: 50 }, request);
    expect(el.style.getPropertyValue('--mx')).toBe('');
    flush();
    expect(el.style.getPropertyValue('--mx')).toBe('50px');
    expect(el.style.getPropertyValue('--my')).toBe('30px');
  });

  it('asks for one frame however many events come, and writes the last place', () => {
    const el = tile();
    const { request, flush, queue } = frames();
    for (const x of [20, 40, 80]) followPointer({ currentTarget: el, clientX: x, clientY: 25 }, request);
    expect(queue).toHaveLength(1);
    flush();
    expect(el.style.getPropertyValue('--mx')).toBe('70px');
    followPointer({ currentTarget: el, clientX: 30, clientY: 25 }, request);
    expect(queue).toHaveLength(1);
  });

  it('writes only on the tile the pointer is over, never on its parent or a neighbour', () => {
    const parent = document.createElement('div');
    const over = tile();
    const beside = tile();
    parent.append(over, beside);
    const { request, flush } = frames();
    followPointer({ currentTarget: over, clientX: 60, clientY: 50 }, request);
    flush();
    expect(over.style.getPropertyValue('--mx')).toBe('50px');
    expect(beside.style.getPropertyValue('--mx')).toBe('');
    expect(parent.style.getPropertyValue('--mx')).toBe('');
  });

  it('ignores a finger, which has no hover', () => {
    const el = tile();
    const { request, queue } = frames();
    followPointer({ currentTarget: el, clientX: 60, clientY: 50, pointerType: 'touch' }, request);
    expect(queue).toHaveLength(0);
  });
});
