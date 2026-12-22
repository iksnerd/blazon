import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { launchChrome, closeChrome } from '../shared/chrome.js';
import { guardNetwork } from '../shared/network.js';
import { buildJob, runPlugin, findingFor, isObject, OptionError, optionFinding } from '../shared/plugin.js';
import { writeFolder } from '../shared/folder.js';
import { planLook } from '../motion/brand.js';
import { ffmpegProgram, ffmpegProblem, startEncoder } from '../motion/ffmpeg.js';
import { settings, showsLogoColor, captureTimeoutMs, timeoutMessage } from './options.js';
import { script, scene } from './scene.js';
import { LogoError, svgOf, writeStage } from './stage.js';
import { frozenMessage, isFrozen, sampleFrames } from './frames.js';
import { FINDING_CODES } from './codes.js';

const name = 'blazon.motion-3d';
const manifest = {
  finding_codes: FINDING_CODES,
  v: 2,
  roles: ['build'],
  title: 'Motion 3D',
  description: 'Render layered logo animations with Godot and Metal on macOS.',
  version: '1.0.0',
  timeout_ms: 360_000,
  env: ['BLAZON_CHROME', 'BLAZON_FFMPEG', 'BLAZON_GODOT', 'HOME', 'TMPDIR'],
};
const finding = findingFor(name);

class CaptureTimeout extends Error {}
class Frozen extends Error {}

async function raster(logo: string, width: number, height: number, file: string) {
  const browser = await launchChrome(process.env, 'rasterize a logo');
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await guardNetwork(page, { page: name, remote: 'none' });
    await page.setContent('<style>body{margin:0}img{display:block;width:100%;height:100vh;object-fit:contain}</style><img>');
    await page.evaluate(async (src) => {
      const img = document.images[0]!;
      img.src = src;
      await img.decode();
    }, logo);
    await page.screenshot({ path: file, omitBackground: true, animations: 'disabled' });
  } finally {
    await closeChrome(browser);
  }
}

function capture(program: string, folder: string, frames: number, fps: number, timeout: number) {
  return new Promise<void>((resolve, reject) => {
    let isStopped = false;
    const child = execFile(
      program,
      [
        '--rendering-method',
        'mobile',
        '--rendering-driver',
        'metal',
        '--audio-driver',
        'Dummy',
        '--write-movie',
        path.join(folder, 'frame.png'),
        '--fixed-fps',
        String(fps),
        '--quit-after',
        String(frames),
      ],
      { cwd: folder, timeout, killSignal: 'SIGKILL', env: { HOME: process.env.HOME, TMPDIR: folder } },
      (error, stdout, stderr) => {
        process.off('SIGTERM', stop);
        if (error?.killed && !isStopped) reject(new CaptureTimeout());
        else if (error || /ERROR:/.test(stderr)) reject(new Error((stderr || error?.message || stdout).slice(0, 600)));
        else resolve();
      },
    );
    function stop() {
      isStopped = true;
      child.kill('SIGKILL');
    }
    process.once('SIGTERM', stop);
  });
}

async function build(text: string) {
  const job = buildJob(text);
  let config;
  try {
    config = settings(job.options);
  } catch (error) {
    if (error instanceof OptionError) return { findings: [optionFinding(name, error)] };
    throw error;
  }
  const { video, scale, fx, accent, background, frames } = config;
  const brand = job.brand;
  if (isObject(brand) && isObject(brand.theme) && isObject(brand.theme.roles)) {
    const roles = brand.theme.roles;
    if (accent) roles.accent = accent;
    if (background) roles[video.theme === 'dark' ? 'inverse' : 'background'] = background;
  }
  const { look, findings: lookFindings } = planLook(brand, video, job.siteDir);
  for (const item of lookFindings) item.code = item.code.replace('blazon.motion/', name + '/');
  const findings = showsLogoColor(config) ? lookFindings : lookFindings.filter((item) => item.code !== `${name}/logo-contrast`);
  if (!look?.logo) return { findings };
  const godot = process.env.BLAZON_GODOT || '/Applications/Godot.app/Contents/MacOS/Godot';
  const ffmpeg = ffmpegProgram(process.env);
  if (process.platform !== 'darwin' || !path.isAbsolute(godot) || !fs.existsSync(godot))
    return {
      findings: [
        finding(
          'godot-missing',
          'warning',
          'godot',
          'No 3D clip was made, and the rest of the build is unaffected. Install Godot 4.7.2 on a Mac with Metal and a logged-in desktop, or set BLAZON_GODOT to its absolute executable path. Remove blazon.motion-3d from plugins if you do not need it; blazon.motion needs no Godot.',
        ),
      ],
    };
  const problem = ffmpegProblem(ffmpeg);
  if (problem) return { findings: [finding('ffmpeg-missing', 'error', 'ffmpeg', problem)] };
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'blazon-metal-'));
  const file = (leaf: string) => path.join(folder, leaf);
  try {
    if (config.engine === 'stage') {
      // Explicit options first, then the look's own colors (a Studio save that named them), then the brand's.
      const colors = { accent: accent ?? config.shot!.accent ?? look.accent, background: background ?? config.shot!.background ?? look.surface };
      await writeStage(folder, name, svgOf(look.logo), { ...config.shot, ...colors }, video, config.transparent, config.quality);
    } else {
      await raster(look.logo, Math.round(video.width * scale), Math.round(video.height * scale * 0.72), file('logo.png'));
      fs.writeFileSync(
        file('settings.json'),
        JSON.stringify({ ...fx!, accent: accent ?? look.accent, settle: Math.min(0.85, (look.motion.revealSeconds * 2) / video.durationSeconds) }),
      );
      fs.writeFileSync(
        file('project.godot'),
        `config_version=5
  [application]
  config/name="Blazon"
  run/main_scene="res://main.tscn"
  config/use_custom_user_dir=false
  [display]
  window/size/mode=1
  window/size/viewport_width=${video.width}
  window/size/viewport_height=${video.height}
  [rendering]
  renderer/rendering_method="mobile"
  viewport/transparent_background=true
  `,
      );
      fs.writeFileSync(file('main.gd'), script);
      fs.writeFileSync(file('main.tscn'), scene);
    }
    await capture(godot, folder, frames, video.fps, captureTimeoutMs);
    const frameFile = (i: number) => file('frame' + String(i).padStart(8, '0') + '.png');
    if (isFrozen(sampleFrames(frames).map((i) => fs.readFileSync(frameFile(i))))) throw new Frozen();
    const files = { mp4: file('logo.mp4'), webm: file('logo.webm') };
    const encoder = startEncoder(ffmpeg, { ...video, background: background ?? look.surface! }, files);
    try {
      for (let i = 0; i < frames; i++) await encoder.write(fs.readFileSync(frameFile(i)));
      await encoder.finish();
    } catch (error) {
      encoder.abort();
      throw error;
    }
    writeFolder(
      job.outDir,
      video.formats.map((format) => [video.name + '.' + format, fs.readFileSync(files[format])]),
    );
  } catch (error) {
    if (error instanceof CaptureTimeout) findings.push(finding('render-timeout', 'error', 'render', timeoutMessage(frames, video.width, video.height, config.engine === 'stage')));
    else if (error instanceof LogoError)
      findings.push(
        finding(
          'logo-unsupported',
          'error',
          `logo.${video.theme === 'dark' ? 'onDark' : 'onLight'}`,
          `${error.message}. The flat presets (eclipse, studio, minimal) draw any logo`,
        ),
      );
    else if (error instanceof Frozen) findings.push(finding('render-failed', 'error', 'render', frozenMessage));
    else findings.push(finding('render-failed', 'error', 'render', (error instanceof Error ? error.message : String(error)).slice(0, 700)));
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
  return { findings };
}
void runPlugin(process.argv.slice(2), manifest, build, 'Could not render the logo', name).then((code) => {
  process.exitCode = code;
});
