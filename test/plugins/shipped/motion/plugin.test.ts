import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { MANIFEST, NAME } from '../../../../src/shipped/motion/request.js';
import { plugin, run, world } from './helpers.js';

// blazon.motion, the plugin blazon ships to render brand motion video from a brand's tokens and logo.
// Seam: the entry, run as blazon runs it, for the answers that need neither a browser nor ffmpeg.

describe('the motion plugin, as blazon starts it', () => {
  it('prints its manifest, which lists the variables it reads', () => {
    const ran = plugin('', {}, ['--blazon-manifest']);
    expect(ran.status, ran.err).toBe(0);
    expect(JSON.parse(ran.out)).toEqual(MANIFEST);
    expect(MANIFEST.env).toEqual(['BLAZON_CHROME', 'BLAZON_FFMPEG', 'HOME', 'TMPDIR']);
  });

  it('exits 2 with the reason on its first line, and writes nothing, when the request is broken', () => {
    const ran = plugin('{ nope');
    expect(ran.status).toBe(2);
    expect(ran.out.split('\n')[0]).toBe('the request is not JSON');
  });

  it('answers a wrong option with option-invalid and exit 0, draws nothing, and does not need a browser or ffmpeg', () => {
    const { ran, findings, outDir } = run(world(), { fps: 0, videos: [{ template: 'lower-third', theme: 'sepia' }] }, { BLAZON_CHROME: '/nonexistent/chrome', BLAZON_FFMPEG: '/nonexistent/ffmpeg' });
    expect(ran.status, ran.out + ran.err).toBe(0);
    expect(findings.map((finding) => finding.code)).toEqual([`${NAME}/option-invalid`, `${NAME}/option-invalid`]);
    expect(fs.readdirSync(outDir)).toEqual([]);
  });

  it.each([
    ['a dark sting with no inverse role', { theme: 'dark' }, { inverse: undefined }, 'theme.roles.inverse'],
    ['a light sting with no background role', { theme: 'light' }, { background: undefined }, 'theme.roles.background'],
    ['a sting with no accent role', {}, { accent: undefined }, 'theme.roles.accent'],
    ['a sting whose accent is not a hex or rgb() color', {}, { accent: 'oklch(70% 0.2 40)' }, 'theme.roles.accent'],
  ])('answers %s with missing-token, exit 0, and nothing written', (_, options, roles, where) => {
    const { ran, findings, outDir } = run(world({ roles }), options, { BLAZON_CHROME: '/nonexistent/chrome', BLAZON_FFMPEG: '/nonexistent/ffmpeg' });
    expect(ran.status, ran.out + ran.err).toBe(0);
    expect(findings).toEqual([expect.objectContaining({ code: `${NAME}/missing-token`, severity: 'error', path: where })]);
    expect(fs.readdirSync(outDir)).toEqual([]);
  });

  it.each([
    ['a dark sting with no onDark logo', { theme: 'dark' }, { onDark: undefined }, 'logo.onDark'],
    ['a light sting with no onLight logo', { theme: 'light' }, { onLight: undefined }, 'logo.onLight'],
    ['a logo that is not in the site', {}, { onDark: 'brand-assets/logos/gone.svg' }, 'logo.onDark'],
    ['a logo that leaves the site', {}, { onDark: '../outside.svg' }, 'logo.onDark'],
  ])('answers %s with missing-logo, exit 0, and nothing written', (_, options, logo, where) => {
    const { ran, findings, outDir } = run(world({ logo }), options, { BLAZON_CHROME: '/nonexistent/chrome', BLAZON_FFMPEG: '/nonexistent/ffmpeg' });
    expect(ran.status, ran.out + ran.err).toBe(0);
    expect(findings).toEqual([expect.objectContaining({ code: `${NAME}/missing-logo`, severity: 'error', path: where })]);
    expect(fs.readdirSync(outDir)).toEqual([]);
  });

  it('answers a title card with no title at all with missing-text, and a title too long for its box with text-too-long, before it starts a browser', () => {
    const none = run(world({ brand: { title: undefined } }), { videos: [{ template: 'title-card' }] }, { BLAZON_CHROME: '/nonexistent/chrome' });
    expect(none.findings).toEqual([expect.objectContaining({ code: `${NAME}/missing-text`, severity: 'error' })]);
    const long = run(world(), { videos: [{ template: 'lower-third', title: 'x'.repeat(101) }] }, { BLAZON_CHROME: '/nonexistent/chrome' });
    expect(long.findings).toEqual([expect.objectContaining({ code: `${NAME}/text-too-long`, severity: 'error' })]);
    expect(fs.readdirSync(none.outDir).concat(fs.readdirSync(long.outDir))).toEqual([]);
  });

  it('answers a lower third with no readable text color on its plate with text-contrast, an error, and nothing written', () => {
    const gray = { accent: '#808080', accentText: '#909090', text: '#8A8A8A', inverseText: '#858585', background: '#888888', inverse: '#868686' };
    const { findings, outDir } = run(world({ roles: gray }), { videos: [{ template: 'lower-third' }] }, { BLAZON_CHROME: '/nonexistent/chrome', BLAZON_FFMPEG: '/nonexistent/ffmpeg' });
    expect(findings).toEqual([expect.objectContaining({ code: `${NAME}/text-contrast`, severity: 'error' })]);
    expect(fs.readdirSync(outDir)).toEqual([]);
  });

  it('answers two videos of one name with option-invalid, and nothing written', () => {
    const { findings, outDir } = run(world(), { videos: [{ template: 'logo-sting' }, { template: 'logo-sting' }] });
    expect(findings.map((finding) => finding.code)).toEqual([`${NAME}/option-invalid`]);
    expect(fs.readdirSync(outDir)).toEqual([]);
  });

  it('answers a missing ffmpeg with ffmpeg-missing and the fix, exit 0, and nothing written, before it starts a browser', () => {
    const { ran, findings, outDir } = run(world(), {}, { BLAZON_CHROME: '/nonexistent/chrome', BLAZON_FFMPEG: '/nonexistent/ffmpeg' });
    expect(ran.status, ran.out + ran.err).toBe(0);
    expect(findings).toEqual([expect.objectContaining({ code: `${NAME}/ffmpeg-missing`, severity: 'error', path: 'ffmpeg' })]);
    expect(findings[0]!.message).toMatch(/Fix: install ffmpeg .* or set BLAZON_FFMPEG/);
    expect(fs.readdirSync(outDir)).toEqual([]);
  });
});
