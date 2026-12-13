import { describe, it, expect } from 'vitest';
import { buildPackage, esc, type Source } from '../../../src/shipped/office-template/ooxml.js';
import type { LayoutPlan, LogoPlan, Plan } from '../../../src/shipped/office-template/plan.js';
import type { LogoAsset } from '../../../src/shipped/office-template/brand.js';

// buildPackage writes the Office file's parts from a plan. office-template.test.ts runs the whole plugin; these call it directly with a small
// plan, to pin what is in the package for each kind of logo and for .potx against .pptx.

/** The stored entries of a zip made by zipOf, by name */
function entries(zip: Buffer): Map<string, Buffer> {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const out = new Map<string, Buffer>();
  for (let k = 0; k < count; k++) {
    const size = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const offset = zip.readUInt32LE(at + 42);
    const name = zip.subarray(at + 46, at + 46 + nameLength).toString('ascii');
    const start = offset + 30 + zip.readUInt16LE(offset + 26) + zip.readUInt16LE(offset + 28);
    out.set(name, zip.subarray(start, start + size));
    at += 46 + nameLength;
  }
  return out;
}
const text = (parts: Map<string, Buffer>, name: string): string => {
  const part = parts.get(name);
  if (!part) throw new Error(`no part ${name}`);
  return part.toString('utf-8');
};

const logoAsset: LogoAsset = { id: 'logos/mark', file: 'brand-assets/mark.svg', format: 'svg', meta: {} as LogoAsset['meta'] };
const box = { x: 100, y: 200, width: 300, height: 400 };
const logo: LogoPlan = { asset: logoAsset, box, clear: 10 };
const title = { name: 'Title <1>', kind: 'title' as const, box, prompt: 'Click & type' };
const layout = (name: string, extra: Partial<LayoutPlan> = {}): LayoutPlan => ({
  name,
  type: 'obj',
  surface: 'primary',
  showMaster: true,
  placeholders: [title, { name: 'Number', kind: 'sldNum', idx: 12, box, prompt: '' }],
  sample: { 'Title <1>': ['Sample title'] },
  ...extra,
});
const plan = (layouts: LayoutPlan[], masterLogo?: LogoPlan): Plan => ({
  master: { placeholders: [title], ...(masterLogo && { logo: masterLogo }) },
  layouts,
  surfaces: { primary: { background: 'lt1', text: 'dk1' }, inverse: { background: 'dk1', text: 'lt1' } },
});
const source = (overrides: Partial<Source> = {}): Source => ({
  title: 'Acme "Co"',
  palette: { dk1: '111111', lt1: 'FFFFFF', dk2: '222222', lt2: 'EEEEEE', accents: ['FF5A1F', '000001', '000002', '000003', '000004', '000005'], hlink: '0000FF', folHlink: '800080', slots: { background: 'lt1', text: 'dk1', inverse: 'dk1', canvas: 'lt2' } },
  fonts: { major: 'Inter', minor: 'Georgia & Co', findings: [] },
  heading: { lineHeight: 1.1, tracking: -0.02 },
  plan: plan([layout('Content'), layout('Section', { surface: 'inverse', accentBar: { x: 0, y: 0, width: 50, height: 5 } })]),
  media: new Map(),
  ext: 'potx',
  ...overrides,
});

describe('esc', () => {
  it('escapes the characters XML reads as markup', () => {
    expect(esc(`a&b <c> "d"`)).toBe('a&amp;b &lt;c&gt; &quot;d&quot;');
  });
});

describe('buildPackage', () => {
  it('gives the same bytes for the same source', () => {
    expect(buildPackage(source()).equals(buildPackage(source()))).toBe(true);
  });

  it('writes a template with no slides, one layout part each, and the template content type', () => {
    const parts = entries(buildPackage(source()));
    expect([...parts.keys()]).toContain('ppt/slideLayouts/slideLayout2.xml');
    expect([...parts.keys()].filter((name) => name.startsWith('ppt/slides/'))).toEqual([]);
    expect(text(parts, '[Content_Types].xml')).toContain('presentationml.template.main+xml');
    expect(text(parts, 'ppt/presentation.xml')).not.toContain('sldIdLst>');
  });

  it('adds a sample slide for each layout in a .pptx', () => {
    const parts = entries(buildPackage(source({ ext: 'pptx' })));
    expect(text(parts, '[Content_Types].xml')).toContain('presentationml.presentation.main+xml');
    expect(text(parts, 'ppt/presentation.xml')).toContain('<p:sldId id="257"');
    const slide = text(parts, 'ppt/slides/slide1.xml');
    expect(slide).toContain('Sample title');
    expect(slide).not.toContain('type="sldNum"');
    expect(text(parts, 'ppt/slides/_rels/slide2.xml.rels')).toContain('slideLayout2.xml');
  });

  it('escapes the brand title and the placeholder text into the parts', () => {
    const parts = entries(buildPackage(source()));
    expect(text(parts, 'docProps/core.xml')).toContain('<dc:title>Acme &quot;Co&quot;</dc:title>');
    expect(text(parts, 'ppt/slideMasters/slideMaster1.xml')).toContain('name="Title &lt;1&gt;"');
    expect(text(parts, 'ppt/slideMasters/slideMaster1.xml')).toContain('Click &amp; type');
    expect(text(parts, 'ppt/theme/theme1.xml')).toContain('typeface="Georgia &amp; Co"');
  });

  it('writes the theme colors, the accent bar and the inverse layout override', () => {
    const parts = entries(buildPackage(source()));
    expect(text(parts, 'ppt/theme/theme1.xml')).toContain('<a:accent1><a:srgbClr val="FF5A1F"/></a:accent1>');
    const section = text(parts, 'ppt/slideLayouts/slideLayout2.xml');
    expect(section).toContain('name="Accent bar"');
    expect(section).toContain('<a:overrideClrMapping bg1="dk1" tx1="lt1"');
    expect(text(parts, 'ppt/slideLayouts/slideLayout1.xml')).toContain('<a:masterClrMapping/>');
  });

  it('turns the heading tracking into hundredths of a point on a title of a layout', () => {
    const parts = entries(buildPackage(source()));
    expect(text(parts, 'ppt/slideLayouts/slideLayout1.xml')).toContain('spc="-40"');
    const none = entries(buildPackage(source({ heading: { lineHeight: 1.1 } })));
    expect(text(none, 'ppt/slideLayouts/slideLayout1.xml')).not.toContain('spc=');
  });

  it('draws a vector logo as shapes, with no media file', () => {
    const vector = { width: 10, height: 10, shapes: [{ fill: 'FF5A1F', segments: [['M', 0, 0], ['L', 10, 0], ['C', 10, 5, 5, 10, 0, 10], ['Z']] as never }] };
    const parts = entries(buildPackage(source({ plan: plan([layout('Content')], logo), media: new Map([[logoAsset.id, { kind: 'vector', vector }]]) })));
    const master = text(parts, 'ppt/slideMasters/slideMaster1.xml');
    expect(master).toContain('<a:srgbClr val="FF5A1F"/>');
    expect(master).toContain('<a:path w="1000" h="1000"><a:moveTo><a:pt x="0" y="0"/></a:moveTo><a:lnTo><a:pt x="1000" y="0"/></a:lnTo><a:cubicBezTo>');
    expect(master).toContain('descr="Acme &quot;Co&quot; logo"');
    expect([...parts.keys()].some((name) => name.startsWith('ppt/media/'))).toBe(false);
  });

  it('embeds a raster logo as a numbered media file with its content type', () => {
    const data = Buffer.from([1, 2, 3]);
    const parts = entries(buildPackage(source({ plan: plan([layout('Content')], logo), media: new Map([[logoAsset.id, { kind: 'raster', ext: 'png', data }]]) })));
    expect(parts.get('ppt/media/logo1.png')).toEqual(data);
    expect(text(parts, 'ppt/slideMasters/_rels/slideMaster1.xml.rels')).toContain('Target="../media/logo1.png"');
    expect(text(parts, '[Content_Types].xml')).toContain('<Default Extension="png" ContentType="image/png"/>');
  });

  it('embeds an SVG logo with its PNG fallback and both content types', () => {
    const svg = Buffer.from('<svg/>');
    const fallback = Buffer.from([9, 9]);
    const parts = entries(buildPackage(source({ plan: plan([layout('Content')], logo), media: new Map([[logoAsset.id, { kind: 'svg', data: svg, fallback }]]) })));
    expect(parts.get('ppt/media/logo1.svg')).toEqual(svg);
    expect(parts.get('ppt/media/logo2.png')).toEqual(fallback);
    const master = text(parts, 'ppt/slideMasters/slideMaster1.xml');
    expect(master).toContain('svgBlip');
    const types = text(parts, '[Content_Types].xml');
    expect(types).toContain('Extension="svg" ContentType="image/svg+xml"');
    expect(types).toContain('Extension="png" ContentType="image/png"');
  });

  it('draws no logo whose asset has no media', () => {
    const parts = entries(buildPackage(source({ plan: plan([layout('Content')], logo) })));
    expect(text(parts, 'ppt/slideMasters/slideMaster1.xml')).not.toContain('Logo logos/mark');
  });
});
