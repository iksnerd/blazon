import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { closeChrome } from '../shared/chrome.js';
import { writeFolder } from '../shared/folder.js';
import { runPlugin, type Finding } from '../shared/plugin.js';
import { takeBlocked } from '../shared/network.js';
import { planLook, type Look } from './brand.js';
import { launch } from './browser.js';
import { EncodeError, ffmpegProblem, ffmpegProgram, INSTALL_HINT, startEncoder } from './ffmpeg.js';
import { finding, parseOptions, type Video } from './options.js';
import { drawFrames } from './render.js';
import { jobFor, MANIFEST, NAME } from './request.js';

// blazon.motion: blazon's build role. Reads one request on standard input, draws each video the options ask for in Chrome one frame at a time, has
// ffmpeg encode the frames as they come, and writes <name>.mp4 and <name>.webm to out_dir. It answers {"findings": [...]}. Wrong options, a brand
// that lacks a color, a logo or a title a template needs, text that does not fit, and a missing or failing ffmpeg are findings with nothing
// written. A broken request, or no browser to draw with, is exit 2 with the reason as the first line of standard output.

const hasError = (findings: Finding[]): boolean => findings.some((item) => item.severity === 'error');

async function build(text: string): Promise<{ findings: Finding[] }> {
  const job = jobFor(text);
  const { videos, findings } = parseOptions(job.options);
  if (hasError(findings)) return { findings };
  const planned: { video: Video; look: Look }[] = [];
  for (const video of videos) {
    const plan = planLook(job.brand, video, job.siteDir);
    findings.push(...plan.findings);
    if (plan.look) planned.push({ video, look: plan.look });
  }
  if (hasError(findings)) return { findings };

  const program = ffmpegProgram(process.env);
  const problem = ffmpegProblem(program);
  if (problem) return { findings: [...findings, finding('ffmpeg-missing', 'error', 'ffmpeg', `${problem}. Fix: ${INSTALL_HINT}`)] };

  const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'blazon-motion-'));
  try {
    const written: [string, Buffer][] = [];
    const browser = await launch(process.env);
    try {
      for (const { video, look } of planned) {
        const files = { mp4: path.join(staging, `${video.name}.mp4`), webm: path.join(staging, `${video.name}.webm`) };
        const encoder = startEncoder(program, { ...video, background: look.surface ?? '' }, files);
        try {
          const drawn = await drawFrames(browser, look, video, encoder);
          findings.push(...drawn.findings);
          if (!drawn.complete) {
            encoder.abort();
            continue;
          }
          await encoder.finish();
        } catch (error) {
          encoder.abort();
          if (!(error instanceof EncodeError)) throw error;
          return { findings: [...findings, finding('ffmpeg-failed', 'error', 'ffmpeg', `${error.message}. Fix: ${INSTALL_HINT}`)] };
        }
        for (const format of video.formats) written.push([`${video.name}.${format}`, fs.readFileSync(files[format])]);
      }
    } finally {
      await closeChrome(browser);
    }
    findings.push(...takeBlocked(NAME));
    // Written once, whole, after every video is finished: a call that ends earlier, or that found an error in any video, leaves out_dir empty
    if (!hasError(findings)) writeFolder(job.outDir, written);
  } finally {
    fs.rmSync(staging, { recursive: true, force: true });
  }
  return { findings };
}

// Not a top-level await: the built program is CommonJS (scripts/build-plugins.mjs), which has none.
void runPlugin(process.argv.slice(2), MANIFEST, build, 'the browser could not draw the video', NAME).then((code) => {
  process.exitCode = code;
});
