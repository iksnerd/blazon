import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT_DIR } from '../plugins/support/spec.js';
import { spawnSync } from './spawn';

const TSX = pathToFileURL(path.join(ROOT_DIR, 'node_modules/tsx/dist/esm/index.mjs')).href;

export interface Ran {
  status: number | null;
  out: string;
  err: string;
}

/** Runs a shipped plugin's entry as blazon starts a plugin: one request on standard input and only the variables it is given. */
export const shippedRunner =
  (entry: string) =>
  (input: string, env: Record<string, string> = {}, args: string[] = []): Ran => {
    const result = spawnSync(process.execPath, ['--import', TSX, entry, ...args], { input, encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir(), ...env } });
    return { status: result.status, out: result.stdout, err: result.stderr };
  };
