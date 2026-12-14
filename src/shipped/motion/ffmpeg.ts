import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { once } from 'node:events';
import type { Video } from './options.js';

// The encoder: one ffmpeg process that reads the PNG frames from standard input (image2pipe) and writes every format asked for, so a frame is
// drawn once. blazon never downloads one: it is the program BLAZON_FFMPEG names, else `ffmpeg` on PATH.

export const INSTALL_HINT = 'install ffmpeg (with libx264 and libvpx-vp9), or set BLAZON_FFMPEG to an ffmpeg program';

/** ffmpeg started and did not finish the video; the message is its last words. */
export class EncodeError extends Error {}

export const ffmpegProgram = (env: NodeJS.ProcessEnv): string => env.BLAZON_FFMPEG || 'ffmpeg';

/** Why the program cannot run, or undefined when it answers `-version`. */
export function ffmpegProblem(program: string): string | undefined {
  const ran = spawnSync(program, ['-version'], { encoding: 'utf-8' });
  if (ran.error) return (ran.error as NodeJS.ErrnoException).code === 'ENOENT' ? `no ffmpeg at ${program}` : `${program} could not be started: ${ran.error.message}`;
  if (ran.status !== 0) return `${program} -version exited with ${ran.status}`;
  return undefined;
}

export interface Encoding extends Pick<Video, 'width' | 'height' | 'fps' | 'formats'> {
  /** `#RRGGBB`: what the MP4 is drawn on, since it has no alpha */
  background: string;
}

/**
 * The arguments of the encode. The input is PNG frames with alpha. The MP4 is the frames laid over the background, converted as BT.709 like the
 * browser's sRGB, in yuv420p; the WebM is the frames as they are, in yuva420p. Every output is single threaded and bitexact (no encoder version,
 * no creation time, no random id), so the same frames give the same bytes.
 */
export function ffmpegArgs(encoding: Encoding, files: Record<'mp4' | 'webm', string>): string[] {
  const { width, height, fps, formats, background } = encoding;
  const convert = 'scale=out_color_matrix=bt709:out_range=tv';
  const chains: string[] = [];
  const outputs: string[][] = [];
  const bitexact = ['-fflags', '+bitexact', '-flags:v', '+bitexact', '-map_metadata', '-1', '-map_chapters', '-1', '-threads', '1'];
  const wanted = formats.length;
  if (formats.includes('mp4')) {
    const source = wanted === 2 ? '[b]' : '[0:v]';
    if (wanted === 2) chains.push('[0:v]split=2[a][b]');
    chains.push(`color=c=0x${background.slice(1)}:s=${width}x${height}:r=${fps},format=rgb24[bg]`, `[bg]${source}overlay=shortest=1:format=auto,${convert},format=yuv420p[mp4]`);
    outputs.push([
      '-map',
      '[mp4]',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-x264-params',
      'threads=1',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_range',
      'tv',
      '-movflags',
      '+faststart',
      ...bitexact,
      files.mp4,
    ]);
  }
  if (formats.includes('webm')) {
    const source = wanted === 2 ? '[a]' : '[0:v]';
    chains.push(`${source}${convert},format=yuva420p[webm]`);
    outputs.push([
      '-map',
      '[webm]',
      '-c:v',
      'libvpx-vp9',
      '-pix_fmt',
      'yuva420p',
      '-crf',
      '24',
      '-b:v',
      '0',
      '-auto-alt-ref',
      '0',
      '-row-mt',
      '0',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_range',
      'tv',
      ...bitexact,
      files.webm,
    ]);
  }
  return [
    '-hide_banner',
    '-loglevel',
    'error',
    '-nostdin',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-c:v',
    'png',
    '-i',
    '-',
    '-filter_complex_threads',
    '1',
    '-filter_complex',
    chains.join(';'),
    ...outputs.flat(),
  ];
}

export interface Encoder {
  /** Hands one PNG frame to ffmpeg, and waits when it is behind */
  write: (png: Buffer) => Promise<void>;
  /** Ends the input, waits for ffmpeg to finish the files, and throws an EncodeError if it did not */
  finish: () => Promise<void>;
  /** Ends ffmpeg without waiting, for a call that stops early */
  abort: () => void;
}

const STDERR_TAIL = 1000;

/** Starts ffmpeg writing `files`. */
export function startEncoder(program: string, encoding: Encoding, files: Record<'mp4' | 'webm', string>): Encoder {
  const child = spawn(program, ffmpegArgs(encoding, files), { stdio: ['pipe', 'ignore', 'pipe'] });
  let said = '';
  child.stderr.on('data', (chunk: Buffer) => {
    said = (said + chunk.toString('utf-8')).slice(-STDERR_TAIL);
  });
  let spawnError: Error | undefined;
  let inputError: Error | undefined;
  const closed = new Promise<number | null>((resolve) => {
    child.once('error', (error) => {
      spawnError = error;
      resolve(null);
    });
    child.once('close', resolve);
  });
  // ffmpeg that stops reading closes the pipe; the reason is its own message, reported by `finish`
  child.stdin.on('error', (error) => {
    inputError = error;
  });
  const failure = (code: number | null): EncodeError =>
    new EncodeError(
      spawnError ? spawnError.message : `${path.basename(program)} exited with ${code}${said.trim() ? `: ${said.trim()}` : inputError ? `: ${inputError.message}` : ''}`,
    );

  return {
    async write(png) {
      try {
        if (child.exitCode === null && !inputError && !child.stdin.write(png)) await Promise.race([once(child.stdin, 'drain'), closed]);
      } catch {
        // The pipe broke because ffmpeg stopped: its own last words are the reason, once it has said them
      }
      if (child.exitCode !== null || inputError) throw failure(await closed);
    },
    async finish() {
      child.stdin.end();
      const code = await closed;
      if (code !== 0) throw failure(code);
    },
    abort() {
      child.kill('SIGKILL');
    },
  };
}
