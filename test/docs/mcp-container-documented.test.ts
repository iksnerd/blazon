import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { mcpDockerfile } from '../../src/builder/mcp-context.js';
import { REPO } from '../support/paths.js';

// The manual carries the container Dockerfile, because the package holds no examples/ folder. The copy must equal the file the container check builds.

describe('the container Dockerfile in the manual', () => {
  it('is the file examples/mcp-container/Dockerfile', () => {
    const file = fs.readFileSync(path.join(REPO, 'examples/mcp-container/Dockerfile'), 'utf-8').trimEnd();
    const manual = fs.readFileSync(path.join(REPO, 'docs/manual/20-blazon-for-agents.md'), 'utf-8');
    expect(manual).toContain('```dockerfile\n' + file + '\n```');
  });
});

describe('the Dockerfile that blazon build writes into the bundle', () => {
  it('is examples/mcp-container/Dockerfile with the version of this blazon pinned', () => {
    const file = fs.readFileSync(path.join(REPO, 'examples/mcp-container/Dockerfile'), 'utf-8');
    const pinned = mcpDockerfile('1.2.3');
    expect(pinned).toContain('\nARG BLAZON_PACKAGE=@iksnerd/blazon@1.2.3\n');
    expect(pinned.replace('ARG BLAZON_PACKAGE=@iksnerd/blazon@1.2.3\n', 'ARG BLAZON_PACKAGE=@iksnerd/blazon\n')).toBe(file);
  });
});
