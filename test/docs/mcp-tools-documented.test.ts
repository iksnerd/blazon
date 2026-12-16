import { describe, it, expect } from 'vitest';
import { OPERATIONS, toolInput, toolOperations } from '../../src/core/operations/index.js';
import { read } from '../support/spec-helpers.js';

// The MCP tools come from one operations list. mcp/README.md and the agents chapter of the manual repeat them by hand, so each
// must name every tool, and the README's tools table must name no tool that does not exist. The skill and manual tests check
// other surfaces; this one checks the tool list itself.

const tools = toolOperations(OPERATIONS);
const readme = read('mcp/README.md');
const chapter = read('docs/manual/20-blazon-for-agents.md');

/** The README's tools table: the lines between "## Tools" and the next heading that are table rows. */
const toolsTable = (readme.split(/^## Tools$/m)[1] ?? '')
  .split(/^#{2,3} /m)[0]!
  .split('\n')
  .filter((line) => line.startsWith('|'));
const rowOf = (name: string) => toolsTable.find((line) => line.startsWith(`| \`${name}\` |`));

it('finds the tools and the table it is checking', () => {
  expect(tools.length).toBeGreaterThanOrEqual(7);
  expect(toolsTable.length).toBeGreaterThanOrEqual(tools.length);
});

describe.each(tools.map((op) => op.name))('the MCP tool %s', (name) => {
  it('is named in backticks in mcp/README.md', () => {
    expect(readme).toContain(`\`${name}\``);
  });

  it('has a row in the README tools table', () => {
    expect(rowOf(name)).toBeDefined();
  });

  it('is named in backticks in the agents chapter of the manual', () => {
    expect(chapter).toContain(`\`${name}\``);
  });

  it('has every argument named in its README row', () => {
    const op = tools.find((candidate) => candidate.name === name)!;
    const row = rowOf(name) ?? '';
    const missing = Object.keys(toolInput(op).properties).filter((argument) => !row.includes(`\`${argument}\``));
    expect(missing).toEqual([]);
  });
});

it('names no tool in the README tools table that does not exist', () => {
  const real = new Set(tools.map((op) => op.name));
  const named = toolsTable.map((line) => /^\| `([a-z]+(?:_[a-z]+)+)` \|/.exec(line)?.[1]).filter((name): name is string => name !== undefined);
  expect(named.filter((name) => !real.has(name))).toEqual([]);
});
