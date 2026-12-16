import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { REPO } from '../support/paths.js';

// The manual carries the container Dockerfile, because the package holds no examples/ folder. The copy must equal the file the container check builds.

describe('the container Dockerfile in the manual', () => {
  it('is the file examples/mcp-container/Dockerfile', () => {
    const file = fs.readFileSync(path.join(REPO, 'examples/mcp-container/Dockerfile'), 'utf-8').trimEnd();
    const manual = fs.readFileSync(path.join(REPO, 'docs/manual/20-blazon-for-agents.md'), 'utf-8');
    expect(manual).toContain('```dockerfile\n' + file + '\n```');
  });
});
