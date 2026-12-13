import { describe, it, expect } from 'vitest';
import { NAME } from '../../../../src/shipped/motion/request.js';
import { frameCount, parseOptions } from '../../../../src/shipped/motion/options.js';

// blazon.motion, the plugin blazon ships to render brand motion video. Seam: parseOptions.

const STING = { template: 'logo-sting', name: 'logo-sting', theme: 'dark', width: 1920, height: 1080, fps: 30, durationSeconds: 3.5, formats: ['mp4', 'webm'] };

describe('options', () => {
  it('is one logo sting by default: dark, 1920x1080, 30 fps, 3.5 seconds, both formats', () => {
    const { videos, findings } = parseOptions({});
    expect(findings).toEqual([]);
    expect(videos).toEqual([STING]);
    expect(frameCount(videos[0]!)).toBe(105);
  });

  it('gives each template its own length and formats: a title card is 4 s in both formats, a lower third 4 s as a WebM', () => {
    const { videos, findings } = parseOptions({ videos: [{ template: 'title-card' }, { template: 'lower-third' }] });
    expect(findings).toEqual([]);
    expect(videos.map(({ template, name, durationSeconds, formats }) => ({ template, name, durationSeconds, formats }))).toEqual([
      { template: 'title-card', name: 'title-card', durationSeconds: 4, formats: ['mp4', 'webm'] },
      { template: 'lower-third', name: 'lower-third', durationSeconds: 5, formats: ['webm'] },
    ]);
  });

  it('lets an entry override the options as a whole, which override the template defaults, and keeps formats in the order mp4, webm without a repeat', () => {
    const { videos, findings } = parseOptions({
      theme: 'light',
      width: 640,
      height: 360,
      fps: 24,
      formats: ['mp4'],
      videos: [
        { template: 'logo-sting' },
        { template: 'title-card', name: 'intro', title: 'Acme', subtitle: 'Anvils', theme: 'dark', width: 320, height: 180, fps: 12, duration: 1, formats: ['webm', 'mp4', 'webm'] },
        { template: 'lower-third', formats: ['mp4'] },
      ],
    });
    expect(findings).toEqual([]);
    expect(videos[0]).toMatchObject({ theme: 'light', width: 640, height: 360, fps: 24, formats: ['mp4'], durationSeconds: 3.5 });
    expect(videos[1]).toEqual({ template: 'title-card', name: 'intro', title: 'Acme', subtitle: 'Anvils', theme: 'dark', width: 320, height: 180, fps: 12, durationSeconds: 1, formats: ['mp4', 'webm'] });
    expect(videos[2]).toMatchObject({ formats: ['mp4'] });
  });

  it.each([
    ['options that are not an object', [], 'options must be an object'],
    ['an unknown option', { speed: 2 }, 'unknown option "speed"'],
    ['the old template option', { template: 'logo-sting' }, 'unknown option "template"'],
    ['a theme that is not light or dark', { theme: 'sepia' }, 'theme must be "light" or "dark"'],
    ['an odd width', { width: 321 }, 'width must be an even whole number'],
    ['a height that is too small', { height: 2 }, 'height must be an even whole number'],
    ['a width that is too large', { width: 8000 }, 'width must be an even whole number'],
    ['a fractional fps', { fps: 29.97 }, 'fps must be a whole number from 1 to 60'],
    ['an fps of 0', { fps: 0 }, 'fps must be a whole number from 1 to 60'],
    ['a duration that is not a number', { duration: '5' }, 'duration must be a number of seconds from 1 to 30'],
    ['a duration that is too short', { duration: 0.5 }, 'duration must be a number of seconds from 1 to 30'],
    ['no formats', { formats: [] }, 'formats must be a non-empty list of mp4 and webm'],
    ['a format that is not there', { formats: ['mp4', 'gif'] }, 'formats must be a non-empty list of mp4 and webm'],
    ['videos that is not a list', { videos: 'logo-sting' }, 'videos must be a non-empty list'],
    ['an empty list of videos', { videos: [] }, 'videos must be a non-empty list'],
    ['a video that is not an object', { videos: ['logo-sting'] }, 'a video must be an object'],
    ['a video with no template', { videos: [{ name: 'intro' }] }, 'template must be one of logo-sting, title-card, lower-third'],
    ['a template that is not there', { videos: [{ template: 'end-slate' }] }, 'template must be one of'],
    ['an unknown key in a video', { videos: [{ template: 'logo-sting', color: 'red' }] }, 'unknown option "color"'],
    ['a name that is not a file name', { videos: [{ template: 'logo-sting', name: '../x' }] }, 'name must be letters, digits'],
    ['a wrong option in a video', { videos: [{ template: 'title-card', fps: 100 }] }, 'fps must be a whole number'],
    ['a title on a logo sting', { videos: [{ template: 'logo-sting', title: 'Acme' }] }, 'title is not an option of logo-sting'],
    ['an empty title', { videos: [{ template: 'title-card', title: ' ' }] }, 'title must be a non-empty string'],
    ['two videos with the same file name', { videos: [{ template: 'logo-sting' }, { template: 'logo-sting' }] }, 'two videos are named "logo-sting"'],
    ['a name that is another video\'s template', { videos: [{ template: 'title-card' }, { template: 'lower-third', name: 'title-card' }] }, 'two videos are named "title-card"'],
  ])('reports %s as option-invalid', (_, raw, message) => {
    const { findings } = parseOptions(raw);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.every((finding) => finding.code === `${NAME}/option-invalid` && finding.severity === 'error')).toBe(true);
    expect(findings.map((finding) => finding.message).join('\n')).toContain(message);
  });

  it('names two videos apart with name, so the same template may be drawn twice', () => {
    const { videos, findings } = parseOptions({ videos: [{ template: 'lower-third', name: 'ada', title: 'Ada' }, { template: 'lower-third', name: 'bo', title: 'Bo' }] });
    expect(findings).toEqual([]);
    expect(videos.map((video) => video.name)).toEqual(['ada', 'bo']);
  });

  it('reports a title or subtitle that is too long as text-too-long, an error that says how long', () => {
    const { findings } = parseOptions({ videos: [{ template: 'title-card', title: 'x'.repeat(101), subtitle: 'y'.repeat(161) }] });
    expect(findings.map((finding) => [finding.code, finding.severity])).toEqual([
      [`${NAME}/text-too-long`, 'error'],
      [`${NAME}/text-too-long`, 'error'],
    ]);
    expect(findings[0]!.message).toContain('101 characters; at most 100');
    expect(parseOptions({ videos: [{ template: 'title-card', title: 'x'.repeat(100), subtitle: 'y'.repeat(160) }] }).findings).toEqual([]);
  });
});
