import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from '../../support/spawn';
import { ROOT_DIR } from '../support/spec.js';
import { tempDir } from '../../support/project';
import { world } from './motion/helpers.js';

// Without Godot the 3D plugin answers with a warning and writes nothing, so a build for someone who never installed Godot still succeeds.
const ENTRY = path.join(ROOT_DIR, 'src/shipped/motion-3d/main.ts');
const TSX = pathToFileURL(path.join(ROOT_DIR, 'node_modules/tsx/dist/esm/index.mjs')).href;
const RAW_LOADER = pathToFileURL(path.join(ROOT_DIR, 'test/support/raw-loader.mjs')).href;

describe('blazon.motion-3d without Godot', () => {
  it.each([{ BLAZON_GODOT: '/nonexistent/Godot' }, { BLAZON_GODOT: 'godot' }])('answers godot-missing as a warning that names the fix, exit 0, nothing written (%j)', (env) => {
    const w = world();
    const outDir = tempDir('blazon-motion3d-out-');
    const request = { v: 2, type: 'build', options: {}, brand: w.brand, site_dir: w.siteDir, out_dir: outDir };
    const ran = spawnSync(process.execPath, ['--import', TSX, '--import', RAW_LOADER, ENTRY], { input: JSON.stringify(request), encoding: 'utf-8', env: { PATH: '/usr/bin:/bin', HOME: os.homedir(), ...env } });
    expect(ran.status, ran.stdout + ran.stderr).toBe(0);
    const findings = JSON.parse(ran.stdout).findings as { code: string; severity: string; message: string }[];
    expect(findings).toEqual([expect.objectContaining({ code: 'blazon.motion-3d/godot-missing', severity: 'warning' })]);
    expect(findings[0]!.message).toMatch(/BLAZON_GODOT/);
    expect(findings[0]!.message).toMatch(/rest of the build is unaffected/);
    expect(fs.readdirSync(outDir)).toEqual([]);
  });
});
