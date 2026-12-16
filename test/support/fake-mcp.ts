import fs from 'node:fs';
import path from 'node:path';
import { tempDir } from './project';

/**
 * A package root whose `mcp/dist/index.js` is a small program standing in for blazon-mcp: it records its pid, arguments and environment
 * next to itself, then runs `behaviour`. The files are how a test waits: never a timer.
 */
export function fakeMcpRoot(behaviour: 'listen' | 'listen-and-flood' | 'exit-early' | 'silent'): { root: string; dir: string } {
  const root = tempDir('blazon-fake-mcp-');
  const dir = path.join(root, 'mcp/dist');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, 'index.js'),
    `const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(2);
fs.writeFileSync(path.join(__dirname, 'pid'), String(process.pid));
fs.writeFileSync(path.join(__dirname, 'launch.json'), JSON.stringify({ args, env: process.env }));
const behaviour = ${JSON.stringify(behaviour)};
if (behaviour === 'exit-early') {
  console.error('blazon-mcp: the brand folder is not readable.');
  process.exit(3);
}
if (behaviour !== 'silent') {
  const given = Number(args[args.indexOf('--port') + 1]);
  console.error('blazon-mcp listening on http://127.0.0.1:' + (given || 43210) + '/mcp');
}
if (behaviour === 'listen-and-flood') {
  // More than a pipe holds: the write only completes when the parent keeps reading.
  const chunk = 'x'.repeat(1024 * 1024) + '\\n';
  let left = 4;
  const next = () => {
    if (left-- === 0) return fs.writeFileSync(path.join(__dirname, 'drained'), 'yes');
    process.stdout.write(chunk, () => process.stderr.write(chunk, next));
  };
  next();
}
setInterval(() => {}, 1 << 30);
`,
  );
  return { root, dir };
}

/** The pid the stand-in recorded, once it has started. */
export const pidOf = (dir: string): number => Number(fs.readFileSync(path.join(dir, 'pid'), 'utf-8'));

/** True while a process with this pid exists. */
export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
