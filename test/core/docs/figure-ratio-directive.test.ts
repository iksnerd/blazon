import { describe, it, expect } from 'vitest';
import { directiveFindings } from '../../../src/core/docs/directives.js';
import type { Asset, AssetCatalog, DocItem } from '../../../src/types/index.js';

const asset = (name: string, status?: 'needs-review'): Asset => ({
  id: `logos/${name}`,
  name,
  category: 'logos',
  format: 'svg',
  url: `logos/${name}.svg`,
  filePath: `assets/logos/${name}.svg`,
  mediaType: 'image/svg+xml',
  bytes: 1,
  ...(status && { meta: { review: { status } } }),
});

function found(markdown: string, ...list: Asset[]) {
  const logos = list.length ? list : [asset('mark')];
  const assets: AssetCatalog = { logos, icons: [], custom: {}, all: logos };
  const doc: DocItem = { slug: 'a', filePath: 'a.md', title: 'A', order: 1, meta: {}, sections: [], markdown, html: '' };
  return directiveFindings([doc], { tokens: { items: [], groupMeta: [] }, assets, hasLogo: true }).map((f) => `${f.code}: ${f.message}`);
}

describe('the ratio argument of blazon:assets and blazon:section', () => {
  it.each(['assets logos ratio=4:3', 'assets logos mark ratio=4:3', 'section logos ratio=1.91:1'])('accepts %s', (directive) => {
    expect(found(`<!-- blazon:${directive} -->`)).toEqual([]);
  });

  it.each([
    ['ratio=4x3', 'ratio=4x3 is not a ratio; write ratio=W:H, such as ratio=4:3'],
    ['ratio=4:0', 'ratio=4:0 is not a ratio; write ratio=W:H, such as ratio=4:3'],
    ['ratio=4:3 ratio=1:1', 'takes one ratio=W:H'],
  ])('rejects %s', (argument, message) => {
    expect(found(`<!-- blazon:assets logos ${argument} -->`)).toEqual([`directive-invalid: <!-- blazon:assets logos ${argument} -->: ${message}`]);
  });

  it('is not an asset name when counting what a page shows that still needs review', () => {
    expect(found('<!-- blazon:assets logos ratio=4:3 -->', asset('a', 'needs-review'))).toEqual(['page-review-pending: Shows 1 asset still marked needs-review: logos/a']);
  });
});
