import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG, DEFAULT_VIEWER_OPTIONS } from '../../../src/core/config/index.js';
import { compileBlazonData } from '../../../src/core/index.js';
import { buildBrandExport } from '../../../src/core/brand/export.js';
import type { BlazonConfig } from '../../../src/types/index.js';
import { tempDir } from '../../support/project';

// The `viewer` block of blazon.json: eight options for the web book, each defaulting to what the book did before the block existed.
// A wrong field is a `config-invalid` on that field and is left out, so the viewer keeps its default for it.

const compile = (viewer?: unknown) => compileBlazonData({ ...DEFAULT_CONFIG, ...(viewer === undefined ? {} : { viewer }) } as BlazonConfig, tempDir());
const invalid = async (viewer: unknown) => (await compile(viewer)).findings.filter((f) => f.code === 'config-invalid');

describe('BlazonData.viewer', () => {
  it('holds every default when the config has no viewer block', async () => {
    expect((await compile()).viewer).toEqual({
      sidebar: 'open',
      tokensPageSize: 25,
      searchNavigate: 'enter',
      colorDots: true,
      motion: 'full',
      breadcrumb: true,
      linkStyle: 'button',
      searchPlaceholder: 'Search tokens and pages',
      technicalMarks: false,
      overview: true,
      hiddenPickers: [],
    });
    expect(DEFAULT_VIEWER_OPTIONS.tokensPageSize).toBe(25);
  });

  it('takes the fields that are set and keeps the default for the rest', async () => {
    const { viewer } = await compile({ sidebar: false, tokensPageSize: 0, motion: 'off' });
    expect(viewer).toEqual({ ...DEFAULT_VIEWER_OPTIONS, sidebar: false, tokensPageSize: 0, motion: 'off' });
  });

  it('accepts each value the manual lists', async () => {
    for (const viewer of [
      { sidebar: 'open' },
      { sidebar: 'rail' },
      { sidebar: false },
      { searchNavigate: 'live' },
      { colorDots: false },
      { motion: 'gentle' },
      { tokensPageSize: 10 },
      { breadcrumb: false },
      { linkStyle: 'text' },
      { linkStyle: 'button' },
      { searchPlaceholder: 'Search the brand' },
    ]) {
      expect(await invalid(viewer), JSON.stringify(viewer)).toEqual([]);
    }
  });

  it('is not in brand.json', async () => {
    const config = { ...DEFAULT_CONFIG, viewer: { motion: 'off' } } as BlazonConfig;
    const root = tempDir();
    const brand = JSON.parse(JSON.stringify(buildBrandExport(await compileBlazonData(config, root), config, root)));
    expect(brand).not.toHaveProperty('viewer');
  });
});

describe('a viewer block that is wrong', () => {
  it.each<[string, unknown, string, string]>([
    [
      'a block that is not an object',
      'rail',
      'viewer',
      'viewer must be an object; known fields: sidebar, tokensPageSize, searchNavigate, colorDots, motion, breadcrumb, linkStyle, searchPlaceholder, technicalMarks, overview, hiddenPickers',
    ],
    [
      'a list',
      [],
      'viewer',
      'viewer must be an object; known fields: sidebar, tokensPageSize, searchNavigate, colorDots, motion, breadcrumb, linkStyle, searchPlaceholder, technicalMarks, overview, hiddenPickers',
    ],
    [
      'an unknown field',
      { sidebars: 'rail' },
      'viewer.sidebars',
      'viewer.sidebars is not a known field; known: sidebar, tokensPageSize, searchNavigate, colorDots, motion, breadcrumb, linkStyle, searchPlaceholder, technicalMarks, overview, hiddenPickers',
    ],
    ['sidebar "closed"', { sidebar: 'closed' }, 'viewer.sidebar', 'viewer.sidebar must be "open", "rail" or false'],
    ['sidebar true', { sidebar: true }, 'viewer.sidebar', 'viewer.sidebar must be "open", "rail" or false'],
    ['a negative page size', { tokensPageSize: -5 }, 'viewer.tokensPageSize', 'viewer.tokensPageSize must be a whole number of rows, 0 or more (0 shows every row)'],
    ['a fractional page size', { tokensPageSize: 2.5 }, 'viewer.tokensPageSize', 'viewer.tokensPageSize must be a whole number of rows, 0 or more (0 shows every row)'],
    ['a page size that is text', { tokensPageSize: '10' }, 'viewer.tokensPageSize', 'viewer.tokensPageSize must be a whole number of rows, 0 or more (0 shows every row)'],
    ['searchNavigate "typing"', { searchNavigate: 'typing' }, 'viewer.searchNavigate', 'viewer.searchNavigate must be "enter" or "live"'],
    ['colorDots as text', { colorDots: 'no' }, 'viewer.colorDots', 'viewer.colorDots must be true or false'],
    ['breadcrumb as text', { breadcrumb: 'no' }, 'viewer.breadcrumb', 'viewer.breadcrumb must be true or false'],
    ['linkStyle "pill"', { linkStyle: 'pill' }, 'viewer.linkStyle', 'viewer.linkStyle must be "button" or "text"'],
    ['an empty searchPlaceholder', { searchPlaceholder: '  ' }, 'viewer.searchPlaceholder', 'viewer.searchPlaceholder must be text of 1 to 40 characters'],
    ['a searchPlaceholder of 41 characters', { searchPlaceholder: 'a'.repeat(41) }, 'viewer.searchPlaceholder', 'viewer.searchPlaceholder must be text of 1 to 40 characters'],
    ['a searchPlaceholder that is a number', { searchPlaceholder: 3 }, 'viewer.searchPlaceholder', 'viewer.searchPlaceholder must be text of 1 to 40 characters'],
    ['motion true', { motion: true }, 'viewer.motion', 'viewer.motion must be "full", "gentle" or "off"'],
  ])('refuses %s, naming the field', async (_name, viewer, path, message) => {
    const found = await invalid(viewer);
    expect(found.map((f) => f.message)).toEqual([message]);
    expect(found[0]).toMatchObject({ severity: 'error', path });
  });

  it('leaves the bad field out and keeps the good ones', async () => {
    const data = await compile({ tokensPageSize: -1, colorDots: false });
    expect(data.viewer).toEqual({ ...DEFAULT_VIEWER_OPTIONS, colorDots: false });
  });
});

describe('viewer.hiddenPickers', () => {
  it('reports a name the resolver does not have', async () => {
    expect((await invalid({ hiddenPickers: ['surfce'] })).map((f) => f.path)).toEqual(['viewer.hiddenPickers[0]']);
  });

  it('refuses a value that is not a list of names', async () => {
    expect((await invalid({ hiddenPickers: 'surface' })).map((f) => f.path)).toEqual(['viewer.hiddenPickers']);
  });
});
