import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { BlazonConfig } from '../types/index.js';
import { inProject } from '../core/confine.js';
import { projectInputs } from '../core/inputs.js';
import { BLAZON_VERSION } from '../core/version.js';
import { MCP_BUNDLE_BRAND_DIR } from './mcp-context.js';

// What `blazon build` writes for the MCP server (RFC 0009): the discovery file in the site, and the bundle, a folder of the brand sources the
// server's tools read, so a container can run blazon-mcp on exactly the sources and the blazon that built the book. A build plugin only
// receives brand.json, never the sources, so this is a step of the build itself.

export const MCP_BUNDLE_MANIFEST = 'blazon-mcp-bundle.json';
export const MCP_DISCOVERY_FILE = 'api/mcp.json';

/** The MCP protocol revision the server speaks over HTTP (RFC 0009). */
const PROTOCOL_VERSION = '2026-07-28';

/** What a copy never takes, at any depth: a repository's history, installed packages, and a file that holds a secret by convention. */
const isLeftOut = (leaf: string): boolean => leaf === '.git' || leaf === 'node_modules' || leaf === '.DS_Store' || leaf.startsWith('.env');

/**
 * The files the server's tools read, as sorted project-relative paths with forward slashes: the files of the inputs (`projectInputs`) that lie
 * in the project. blazon.lock is not one: it pins a commit, which a container running the version in the manifest cannot be at. An icon
 * package in node_modules is not one either; the container installs it.
 */
export function mcpBundleFiles(config: BlazonConfig, cwd: string): string[] {
  const files = new Set<string>();
  const add = (file: string) => {
    if (!inProject(cwd, file)) return;
    files.add(path.relative(cwd, file).split(path.sep).join('/'));
  };
  const walk = (folder: string) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (isLeftOut(entry.name)) continue;
      const full = path.join(folder, entry.name);
      const stat = fs.statSync(full, { throwIfNoEntry: false });
      if (stat?.isDirectory()) walk(full);
      else if (stat?.isFile()) add(full);
    }
  };
  for (const input of projectInputs(config, cwd)) {
    if (input.holdsOnly || input.unwatched) continue;
    const stat = fs.statSync(input.path, { throwIfNoEntry: false });
    if (input.folder && stat?.isDirectory()) walk(input.path);
    else if (!input.folder && stat?.isFile() && !isLeftOut(path.basename(input.path))) add(input.path);
  }
  // The plugin pins the config's allowlist is checked against; a book with none has no such file
  const pins = path.join(cwd, 'blazon.plugins.lock');
  if (fs.existsSync(pins)) add(pins);
  return [...files].sort();
}

/** Empties `bundleDir` and writes the sources into its `brand/` folder and the manifest next to it (the files are relative to `brand/`). The same sources give the same bytes: no date, no absolute path. */
export function writeMcpBundle(config: BlazonConfig, cwd: string): string {
  const bundleDir = path.resolve(cwd, config.mcp!.bundleDir!);
  const files = mcpBundleFiles(config, cwd);
  const digest = crypto.createHash('sha256');
  fs.rmSync(bundleDir, { recursive: true, force: true });
  for (const file of files) {
    const bytes = fs.readFileSync(path.join(cwd, file));
    digest.update(file).update('\0').update(bytes).update('\0');
    const dest = path.join(bundleDir, MCP_BUNDLE_BRAND_DIR, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, bytes);
  }
  fs.mkdirSync(bundleDir, { recursive: true });
  fs.writeFileSync(path.join(bundleDir, MCP_BUNDLE_MANIFEST), `${JSON.stringify({ blazon: BLAZON_VERSION, files, digest: digest.digest('hex') }, null, 2)}\n`);
  return bundleDir;
}

/** `api/mcp.json` in the built site: where an agent finds the server. It holds no token. */
export function writeMcpDiscovery(config: BlazonConfig, siteDir: string): void {
  const file = path.join(siteDir, MCP_DISCOVERY_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const document = { auth: { scheme: 'bearer' }, format: 'blazon-mcp', protocolVersion: PROTOCOL_VERSION, transport: 'streamable-http', url: config.mcp!.url!, version: 1 };
  fs.writeFileSync(file, `${JSON.stringify(document, null, 2)}\n`);
}
