import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const PRESS = path.join(import.meta.dirname, '..', '..', 'examples', 'lantern-notes', 'assets', 'press');

describe('examples/lantern-notes press images', () => {
  const sidecars = readdirSync(PRESS).filter((file) => file.endsWith('.json'));

  it('has five images, each with a sidecar', () => {
    expect(sidecars).toHaveLength(5);
    for (const sidecar of sidecars) {
      expect(statSync(path.join(PRESS, sidecar.replace(/\.json$/, '.png'))).size).toBeGreaterThan(1000);
    }
  });

  it('gives every image one plain line of alt text, at most 200 characters', () => {
    for (const sidecar of sidecars) {
      const { alt } = JSON.parse(readFileSync(path.join(PRESS, sidecar), 'utf8')) as { alt?: unknown };
      expect(typeof alt, sidecar).toBe('string');
      expect((alt as string).trim(), sidecar).toMatch(/^[^\r\n]+$/);
      expect([...(alt as string).trim()].length, sidecar).toBeLessThanOrEqual(200);
    }
  });
});
