import { describe, it, expect } from 'vitest';
import { ffmpegArgs, ffmpegProblem, ffmpegProgram, type Encoding } from '../../../../src/shipped/motion/ffmpeg.js';

// The arguments of the one ffmpeg process that writes every format asked for. The same frames must give the same bytes, so what matters is
// which chains and outputs are there for each set of formats.

const files = { mp4: '/out/a.mp4', webm: '/out/a.webm' };
const encoding = (formats: Encoding['formats']): Encoding => ({ width: 1280, height: 720, fps: 30, formats, background: '#FF5A1F' });
const filter = (args: string[]) => args[args.indexOf('-filter_complex') + 1]!;

describe('ffmpegArgs', () => {
  it('splits the frames once when both formats are asked for, and writes both files', () => {
    const args = ffmpegArgs(encoding(['mp4', 'webm']), files);
    expect(filter(args)).toContain('[0:v]split=2[a][b]');
    expect(filter(args)).toContain('color=c=0xFF5A1F:s=1280x720:r=30');
    expect(filter(args)).toContain('[bg][b]overlay');
    expect(filter(args)).toContain('[a]scale=out_color_matrix=bt709:out_range=tv,format=yuva420p[webm]');
    expect(args).toContain(files.mp4);
    expect(args).toContain(files.webm);
    expect(args[args.indexOf('-framerate') + 1]).toBe('30');
  });

  it('draws only the MP4, on the background, from the input as it is', () => {
    const args = ffmpegArgs(encoding(['mp4']), files);
    expect(filter(args)).not.toContain('split');
    expect(filter(args)).toContain('[bg][0:v]overlay');
    expect(args).toContain('libx264');
    expect(args).not.toContain('libvpx-vp9');
    expect(args).not.toContain(files.webm);
  });

  it('keeps the alpha for a WebM alone and writes no MP4', () => {
    const args = ffmpegArgs(encoding(['webm']), files);
    expect(filter(args)).toBe('[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuva420p[webm]');
    expect(args).toContain('yuva420p');
    expect(args).not.toContain(files.mp4);
  });

  it('is single threaded and bitexact for every output, so the same frames give the same bytes', () => {
    const args = ffmpegArgs(encoding(['mp4', 'webm']), files);
    expect(args.filter((arg) => arg === '+bitexact')).toHaveLength(4);
    expect(args.filter((arg) => arg === '-map_metadata')).toHaveLength(2);
    expect(args[args.indexOf('-filter_complex_threads') + 1]).toBe('1');
  });
});

describe('ffmpegProgram and ffmpegProblem', () => {
  it('uses BLAZON_FFMPEG when it is set and ffmpeg on PATH when it is not or is empty', () => {
    expect(ffmpegProgram({ BLAZON_FFMPEG: '/opt/ff' })).toBe('/opt/ff');
    expect(ffmpegProgram({})).toBe('ffmpeg');
    expect(ffmpegProgram({ BLAZON_FFMPEG: '' })).toBe('ffmpeg');
  });

  it('says why a program that is not there cannot run', () => {
    expect(ffmpegProblem('/nonexistent/blazon-ffmpeg')).toMatch(/\/nonexistent\/blazon-ffmpeg could not be started/);
  });

  it('says so when the program answers -version with a failure, and accepts one that succeeds', () => {
    expect(ffmpegProblem('false')).toBe('false -version exited with 1');
    expect(ffmpegProblem('true')).toBeUndefined();
  });
});
