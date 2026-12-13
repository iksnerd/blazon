import fs from 'node:fs';
import path from 'node:path';

function resolveLogo(root, name) {
  if (typeof name !== 'string' || !name.toLowerCase().endsWith('.svg') || path.isAbsolute(name) || name.includes(':') || name.split(/[\\/]/).includes('..'))
    throw new Error('Expected a site-relative SVG logo');
  const file = fs.realpathSync(path.resolve(root, name));
  const rel = path.relative(root, file);
  if (rel.startsWith('..' + path.sep) || path.isAbsolute(rel) || !fs.statSync(file).isFile()) throw new Error('Logo must be a file inside the built site');
  return fs.readFileSync(file, 'utf8');
}

export function artwork(input, settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error('Expected a settings object');
  if (path.extname(input).toLowerCase() !== '.json') return { svg: fs.readFileSync(input, 'utf8'), config: settings };
  const file = fs.realpathSync(input);
  const brand = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (brand?.format !== 'blazon-brand' || brand.version !== 2) throw new Error('Expected a version 2 Blazon brand export');
  const { theme = 'dark', ...overrides } = settings;
  if (theme !== 'light' && theme !== 'dark') throw new Error('Theme must be light or dark');
  const roles = brand.theme?.roles;
  const dark = theme === 'dark';
  const svg = resolveLogo(path.dirname(file), brand.logo?.[dark ? 'onDark' : 'onLight']);
  const config = { accent: roles?.accent, background: roles?.[dark ? 'inverse' : 'background'], ...overrides };
  for (const field of ['accent', 'background']) {
    if (typeof config[field] !== 'string' || !/^#[0-9a-f]{6}$/i.test(config[field])) throw new Error('Supply a #RRGGBB ' + field + ' in the brand or settings');
  }
  return { svg, config };
}
