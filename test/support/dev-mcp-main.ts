// A program that runs `blazon dev --mcp` against a stand-in package root, so a test can end it with a signal.
// Usage: node --import tsx test/support/dev-mcp-main.ts <brand folder> <package root>
import { runDev } from '../../src/cli/commands/dev.js';

const [brand, root] = process.argv.slice(2);
await runDev(brand!, undefined, { mcp: { port: 0, root: root! } });
