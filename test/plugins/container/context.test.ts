import { describe, it, expect } from 'vitest';
import { dockerfile, imageName, readme } from '../../../src/shipped/container/context.js';
import { optionFindings } from '../../../src/shipped/container/options.js';

describe('imageName', () => {
  it.each([
    ['Acme', 'acme-brand'],
    ['Acme Brand Book', 'acme-brand'],
    ['Acme._Co', 'acme-co-brand'],
    ['Blazon Brand Book', 'brand'],
    [undefined, 'brand'],
  ])('%s is %s', (title, name) => {
    expect(imageName(title)).toBe(name);
  });
});

describe('the Dockerfile label', () => {
  it('escapes a quote, a backslash and a $, and makes a line break a space', () => {
    expect(dockerfile('Acme "Q" \\ $HOME\nCo')).toContain('org.opencontainers.image.title="Acme \\"Q\\" \\\\ \\$HOME Co" \\\n');
  });
});

describe('the name of the book', () => {
  it('does not say brand book twice', () => {
    expect(readme('Acme Brand Book')).toMatch(/^A folder that docker build turns into an image serving the Acme Brand Book\. /);
    expect(dockerfile('Acme')).toContain('description="The Acme brand book, served by Caddy"');
    expect(readme(undefined)).toMatch(/serving the brand book\. /);
  });
});

describe('optionFindings', () => {
  it('is empty for none and for {}', () => {
    expect(optionFindings(undefined)).toEqual([]);
    expect(optionFindings({})).toEqual([]);
  });

  it('names each key, in order', () => {
    expect(optionFindings({ b: 1, a: 2 }).map((f) => f.message)).toEqual(['unknown option "a": blazon.container takes no options', 'unknown option "b": blazon.container takes no options']);
  });
});
