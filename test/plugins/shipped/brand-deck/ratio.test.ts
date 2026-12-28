import { describe, it, expect } from 'vitest';
import { membersOf } from '../../../../src/shipped/brand-deck/plan/assets.js';
import type { Asset, Brand } from '../../../../src/shipped/brand-deck/brand.js';

const brand = { assets: ['a', 'b'].map((name) => ({ id: `shop/${name}`, name, category: 'shop', format: 'png', file: `${name}.png` }) as Asset) } as Brand;
const listed = (...args: string[]) => membersOf(brand, { name: 'assets', args }).map((asset) => asset.name);

describe('a figure directive with a ratio, in the deck', () => {
  it('lists the same assets as without it', () => {
    expect(listed('shop', 'ratio=4:3')).toEqual(['a', 'b']);
    expect(listed('shop', 'b', 'ratio=4:3')).toEqual(['b']);
  });
});
