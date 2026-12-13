import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const [manifest, destination] = process.argv.slice(2);
if (!manifest || !destination) throw new Error('Usage: node scripts/cinematic/batch.mjs jobs.json new-directory');
const jobs = JSON.parse(fs.readFileSync(manifest, 'utf8'));
if (!Array.isArray(jobs) || !jobs.length) throw new Error('Expected a non-empty job list');
const names = new Set();
const resolve = (file) => path.resolve(path.dirname(manifest), file);
const commands = jobs.map((job) => {
  if (!job || typeof job.name !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/.test(job.name) || names.has(job.name)) throw new Error('Use unique lowercase file names');
  names.add(job.name);
  if (
    Object.keys(job).some((k) => !['name', 'fps', 'input', 'settings', 'uhd', 'hd', 'audio', 'delay'].includes(k)) ||
    ['uhd', 'hd'].some((k) => k in job && typeof job[k] !== 'boolean') ||
    (job.uhd && job.hd)
  )
    throw new Error('Invalid batch options');
  const args = [fileURLToPath(new URL('./render.mjs', import.meta.url)), resolve(job.input), path.resolve(destination, job.name)];
  if (job.settings) args.push(resolve(job.settings));
  if (job.fps !== undefined) {
    if (![30, 60].includes(job.fps)) throw new Error('Invalid fps');
    args.push('--fps', String(job.fps));
  }
  if (job.uhd) args.push('--uhd');
  if (job.hd) args.push('--hd');
  if (job.audio) args.push('--audio', resolve(job.audio));
  if (job.delay !== undefined) args.push('--delay', String(job.delay));
  return args;
});
fs.mkdirSync(destination);
for (const args of commands) execFileSync(process.execPath, args, { stdio: 'inherit' });
