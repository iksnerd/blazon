import fs from 'node:fs';
import path from 'node:path';
import pc from '../../core/colors.js';
import {
  buildMcpConfig,
  buildMcpHttpConfig,
  DEFAULT_MCP_NAME,
  isMcpClient,
  isMcpName,
  MCP_CLIENTS,
  INCOMPLETE_INSTALL,
  isSourceCheckout,
  resolveMcpLaunch,
  type McpClient,
} from '../../core/mcp-config.js';
import { mcpUrlProblem } from '../../core/mcp-url.js';
import { brandServerName } from './mcp-name.js';
import { UsageError } from '../errors.js';
import { printJson } from '../read.js';
import { runMcpCheck } from './mcp-check.js';

/**
 * `blazon mcp --print-config [--client c] [--brand dir] [--name n]`: prints what registers blazon-mcp (stdio) in a client, under the brand's name
 * (its title as a slug, `acme-brand`) or `--name`. Writes no file.
 * `blazon mcp --check [--client c] [--brand dir]`: says whether the server is built, can find blazon, answers a real MCP handshake and is registered.
 * Exits 0, or 2 for an unknown client, both flags or neither. `--check` exits 1 when the server is not ready; `--print-config` exits 1 when an install has lost its server file, because there is no command that works.
 */
export async function runMcp(
  options: { printConfig?: boolean; check?: boolean; client?: string; brand?: string; name?: string; url?: string; json?: boolean; root?: string } = {},
): Promise<number> {
  if (options.printConfig && options.check) throw new UsageError('give --print-config or --check, not both. See blazon mcp --help.', undefined, 'conflicting-options');
  if (!options.printConfig && !options.check)
    throw new UsageError(
      'give --print-config to print the config that registers blazon-mcp in a client, or --check to test that it works; neither writes a file. See blazon mcp --help.',
      undefined,
      'missing-argument',
    );
  const client: McpClient = options.client === undefined ? 'claude-code' : (options.client as McpClient);
  if (options.client !== undefined && !isMcpClient(options.client))
    throw new UsageError(`unknown client "${options.client}"; the clients are ${MCP_CLIENTS.join(', ')}.`, undefined, 'invalid-option-value');
  const brand = options.brand === undefined ? undefined : path.resolve(process.cwd(), options.brand);
  if (options.name !== undefined && !isMcpName(options.name))
    throw new UsageError(
      `--name takes letters, digits, hyphens and underscores, 64 at most, starting with a letter or digit; "${options.name}" is not one.`,
      undefined,
      'invalid-option-value',
    );
  if (options.url !== undefined) {
    if (options.check) throw new UsageError('--url goes with --print-config: --check tests the stdio server on this machine.', undefined, 'conflicting-options');
    if (client !== 'claude-code')
      throw new UsageError('--url prints the Claude Code entry only; give --client claude-code or leave --client out.', undefined, 'invalid-option-value');
    if (options.brand !== undefined) throw new UsageError('--url names a server that runs elsewhere, so --brand does not apply. Leave it out.', undefined, 'conflicting-options');
    const problem = mcpUrlProblem(options.url);
    if (problem) throw new UsageError(`--url ${problem}.`, undefined, 'invalid-option-value');
    const config = buildMcpHttpConfig(options.url, options.name);
    if (options.json) {
      printJson('mcp', true, { client, name: options.name ?? DEFAULT_MCP_NAME, built: true, url: options.url, snippets: config.snippets });
      return 0;
    }
    console.log(`\n  ${pc.bold(config.title)}`);
    for (const snippet of config.snippets) console.log(`\n  ${pc.dim(snippet.label)}\n\n${snippet.text.replace(/^/gm, '  ')}`);
    console.log('');
    return 0;
  }
  if (options.check) {
    const folder = brand ?? process.cwd();
    if (!fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory()) throw new UsageError(`the brand folder ${folder} does not exist.`, undefined, 'no-folder');
    return runMcpCheck({
      client,
      brand: folder,
      ...(options.name !== undefined && { name: options.name }),
      ...(options.root && { root: options.root }),
      ...(options.json && { json: true }),
    });
  }
  const name = options.name ?? (await brandServerName(brand ?? process.cwd()));
  const launch = resolveMcpLaunch(options.root);
  if (!launch.built && !isSourceCheckout(options.root)) {
    // An install without its server file is damaged: every command printed would fail, so say so and print none.
    if (options.json) printJson('mcp', false, { client, name, built: false, ...(brand && { brand }), note: INCOMPLETE_INSTALL, snippets: [] });
    else console.error(`\n  ${pc.yellow(INCOMPLETE_INSTALL)}\n`);
    return 1;
  }
  const config = buildMcpConfig(client, launch, brand, name);
  if (options.json) {
    printJson('mcp', true, { client, name, built: config.built, ...(brand && { brand }), ...(config.note && { note: config.note }), snippets: config.snippets });
    return 0;
  }
  console.log(`\n  ${pc.bold(config.title)}`);
  for (const snippet of config.snippets) console.log(`\n  ${pc.dim(snippet.label)}\n\n${snippet.text.replace(/^/gm, '  ')}`);
  if (config.note) console.log(`\n  ${pc.yellow(config.note)}`);
  console.log('');
  return 0;
}
