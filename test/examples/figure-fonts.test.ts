import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO } from '../support/paths';

// The book draws a figure as an <img>, and an image cannot use the page's web fonts: text in it that does not bring its own font is set
// in whatever the reader's computer has, and a printed book embeds that instead (Helvetica and Courier, once).

const svgs = ['examples/blazon', 'examples/lantern-notes'].flatMap((project) =>
  (fs.readdirSync(path.join(REPO, project, 'assets'), { recursive: true }) as string[])
    .filter((file) => file.endsWith('.svg'))
    .map((file) => ({ project, file: path.join(project, 'assets', file) })),
);

describe('text in an example figure', () => {
  const withText = svgs.map((svg) => ({ ...svg, text: fs.readFileSync(path.join(REPO, svg.file), 'utf-8') })).filter((svg) => /<text\b/.test(svg.text));

  it('is found in some figures, so the cases below are not empty', () => {
    expect(withText.length).toBeGreaterThanOrEqual(3);
  });

  it.each(withText)('$file carries the font its text names', ({ project, text }) => {
    const families = new Set([...text.matchAll(/<text\b[^>]*font-family="'?([^,'"]+)/g)].map((found) => found[1]!));
    expect(families.size).toBeGreaterThan(0);
    const fonts = fs.readdirSync(path.join(REPO, project, 'fonts')).map((file) => fs.readFileSync(path.join(REPO, project, 'fonts', file)).toString('base64'));
    for (const family of families) {
      const face = new RegExp(`@font-face\\s*\\{[^}]*font-family:\\s*'${family}';[^}]*url\\(data:font/woff2;base64,([^)]+)\\)`).exec(text);
      expect(face, `no @font-face for ${family}`).not.toBeNull();
      // The project's own font file, whole: not a different or a cut-off one
      expect(fonts).toContain(face![1]);
    }
  });
});
