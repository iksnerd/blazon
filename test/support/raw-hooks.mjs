import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAW = /\?raw$/;

export async function resolve(specifier, context, nextResolve) {
  if (!RAW.test(specifier)) return nextResolve(specifier, context);
  const resolved = await nextResolve(specifier.replace(RAW, ''), context);
  return { ...resolved, url: `${resolved.url}?raw`, shortCircuit: true };
}

export function load(url, context, nextLoad) {
  if (!RAW.test(url)) return nextLoad(url, context);
  const text = fs.readFileSync(fileURLToPath(url.replace(RAW, '')), 'utf-8');
  return { format: 'module', source: `export default ${JSON.stringify(text)};`, shortCircuit: true };
}
