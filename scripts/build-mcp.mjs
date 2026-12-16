// Builds the MCP server into the one file mcp/dist/index.js: mcp/src/index.ts with the MCP SDK and zod bundled in, an ES module with
// a shebang that resolves nothing from node_modules when it runs. Both packages stay in mcp/package.json "dependencies" for the
// build and the tests, and in no dependency list of the published package, the way scripts/build-plugins.mjs bundles pptxgenjs.
// The output is a pure function of the sources: no build stamp, no hashed names, no source map (a map would hold absolute paths).
import fs from 'node:fs';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf-8'));

/** The versions the bundle freezes: blazon's own, and the two packages it carries. `blazon-mcp --version` prints them. */
export function bundledVersions() {
  return {
    blazon: read('package.json').version,
    sdk: read('node_modules/@modelcontextprotocol/server/package.json').version,
    zod: read('node_modules/zod/package.json').version,
  };
}

/** The files built from a source entry: `index.js` is the `blazon-mcp` bin, `handler.js` is `@iksnerd/blazon/mcp`. */
const ENTRIES = [
  { source: 'mcp/src/index.ts', output: 'index.js' },
  { source: 'mcp/src/handler.ts', output: 'handler.js' },
];

/** Builds into `outDir` (default mcp/dist) and returns the path of the bin, index.js. handler.js and handler.d.ts are written beside it. */
export async function buildMcp(outDir = path.join(root, 'mcp/dist')) {
  const versions = bundledVersions();
  fs.mkdirSync(outDir, { recursive: true });
  for (const { source, output } of ENTRIES) {
    await build({
      configFile: false,
      logLevel: 'warn',
      define: { __BLAZON_MCP_VERSIONS__: JSON.stringify(versions) },
      ssr: { noExternal: true },
      build: {
        target: 'node24',
        outDir,
        emptyOutDir: false,
        copyPublicDir: false,
        minify: false,
        sourcemap: false,
        reportCompressedSize: false,
        // An ssr build resolves the `node` export condition: the lib build resolves `browser`, and the SDK's stdio transport throws there.
        ssr: path.join(root, source),
        rollupOptions: {
          external: [...builtinModules.flatMap((name) => [name, `node:${name}`]), /^node:/],
          // The default adds a `// <module path>` comment to each module, which would put this machine's folders in the file.
          experimental: { attachDebugInfo: 'none' },
          // Each entry is one self-contained file: a consumer resolves nothing from node_modules, and no chunk is shared between them.
          output: { entryFileNames: output, codeSplitting: false },
        },
      },
    });
  }
  fs.copyFileSync(path.join(root, 'mcp/src/handler.d.ts'), path.join(outDir, 'handler.d.ts'));
  const file = path.join(outDir, 'index.js');
  fs.chmodSync(file, 0o755);
  return file;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const file = await buildMcp();
  console.log(`build-mcp: ${path.relative(root, file)} (${fs.statSync(file).size} bytes)`);
}
