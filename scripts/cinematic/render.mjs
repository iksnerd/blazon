import { prepare, writeAssets } from './prepare.mjs';
import { session } from './session.mjs';
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const {
  values,
  positionals: [input, destination, options, ...extra],
} = parseArgs({
  allowPositionals: true,
  options: { fps: { type: 'string' }, edit: { type: 'boolean' }, smoke: { type: 'boolean' }, uhd: { type: 'boolean' }, audio: { type: 'string' }, delay: { type: 'string' } },
});
const edit = !!(values.edit || values.smoke);
const delay = Number(values.delay ?? 0);
if (extra.length || (values.delay && !values.audio) || !Number.isInteger(delay) || delay < 0 || delay >= 4000 || (edit && (values.uhd || values.audio)))
  throw new Error('Invalid render options');
const audio = values.audio ? path.resolve(values.audio) : null;
if (audio && !fs.statSync(audio).isFile()) throw new Error('Expected local audio file');
if (!input || !destination) throw new Error('Usage: node scripts/cinematic/render.mjs logo.svg|brand.json new-directory [settings.json]');
const settings = options ? JSON.parse(fs.readFileSync(options, 'utf8')) : {};
if (values.fps !== undefined) settings.fps = Number(values.fps);
if (settings.studio?.hdr?.startsWith?.('./')) settings.studio.hdr = path.resolve(path.dirname(options), settings.studio.hdr);
const shot = await prepare(input, settings, edit, !!values.smoke);
const { data } = shot;
const uhd = !edit && (values.uhd || shot.settings.resolution === 'uhd');
const fps = shot.settings.fps,
  frames = 4 * fps;
const out = path.resolve(destination);
fs.mkdirSync(out);
if (!edit) fs.writeFileSync(path.join(out, 'logo.glb'), data);
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'blazon-stage-'));
const abort = new AbortController();
const stop = () => abort.abort();
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
async function run(command, args, timeout = 180000) {
  const result = await promisify(execFile)(command, args, {
    cwd,
    signal: abort.signal,
    timeout,
    killSignal: 'SIGKILL',
    env: { HOME: os.homedir(), TMPDIR: cwd, PATH: process.env.PATH },
  });
  const diagnostics = [result.stdout, result.stderr].filter((stream) => stream.includes('ERROR:'));
  if (diagnostics.length) throw new Error(diagnostics.join('\n'));
}
try {
  writeAssets(cwd, shot);
  fs.writeFileSync(path.join(cwd, 'settings.json'), JSON.stringify(shot.settings));
  fs.copyFileSync(new URL('./studio_lighting.gd', import.meta.url), path.join(cwd, 'studio_lighting.gd'));
  if (edit) fs.copyFileSync(new URL('./controls.gd', import.meta.url), path.join(cwd, 'controls.gd'));
  fs.copyFileSync(new URL('./finish.gdshader', import.meta.url), path.join(cwd, 'finish.gdshader'));
  fs.copyFileSync(new URL('./stage.gd', import.meta.url), path.join(cwd, 'stage.gd'));
  fs.writeFileSync(
    path.join(cwd, 'project.godot'),
    `config_version=5
[application]
config/name="BlazonStage"
run/main_scene="res://stage.tscn"
[display]
window/size/mode=${edit && !values.smoke ? 0 : 1}
window/size/viewport_width=${uhd ? 3840 : 1280}
window/size/viewport_height=${uhd ? 2160 : 720}
[rendering]
renderer/rendering_method="mobile"
`,
  );
  fs.writeFileSync(
    path.join(cwd, 'stage.tscn'),
    `[gd_scene format=3]
[ext_resource type="Script" path="res://${edit ? 'controls' : 'stage'}.gd" id="1"]
[node name="Stage" type="${edit ? 'CanvasLayer' : 'Node3D'}"]
script = ExtResource("1")
`,
  );
  const godot = process.env.BLAZON_GODOT || '/Applications/Godot.app/Contents/MacOS/Godot';
  const base = ['--rendering-method', 'mobile', '--rendering-driver', 'metal', '--audio-driver', 'Dummy'];
  if (edit) {
    const studio = session({ cwd, out, shot, input, settings });
    try {
      await run(godot, base, values.smoke ? (process.env.BLAZON_SMOKE_IMPORT ? 600000 : 20000) : 0);
    } finally {
      await studio.close();
    }
    if (values.smoke) fs.copyFileSync(path.join(cwd, 'editor.png'), path.join(out, 'editor.png'));
    if (values.smoke && !fs.existsSync(path.join(out, 'resolved.json'))) throw new Error('Studio failed to publish save');
  } else {
    const progress = process.send && setInterval(() => process.send?.((fs.readdirSync(cwd).filter((f) => /^frame\d{8}\.png$/.test(f)).length * 0.96) / frames), 250);
    try {
      await run(godot, [...base, '--write-movie', path.join(cwd, 'frame.png'), '--fixed-fps', String(fps), '--quit-after', String(frames)], uhd ? 480000 : 180000);
    } finally {
      clearInterval(progress);
    }
    if (fs.readdirSync(cwd).filter((f) => /^frame\d{8}\.png$/.test(f)).length !== frames) throw new Error('Incomplete render');
    const samples = new Set(
      Array.from({ length: 6 }, (_, i) => Math.round((i * (frames - 1)) / 5)).map((i) =>
        createHash('sha256')
          .update(fs.readFileSync(path.join(cwd, 'frame' + String(i).padStart(8, '0') + '.png')))
          .digest('hex'),
      ),
    );
    if (samples.size < 5) throw new Error('Godot returned frozen frames');
    await run(process.env.BLAZON_FFMPEG || 'ffmpeg', [
      '-v',
      'error',
      '-framerate',
      String(fps),
      '-i',
      'frame%08d.png',
      ...(audio ? ['-protocol_whitelist', 'file', '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-af', 'adelay=' + delay + ':all=1,apad', '-c:a', 'aac', '-t', '4'] : []),
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      'preview.mp4',
    ]);
    fs.copyFileSync(path.join(cwd, 'preview.mp4'), path.join(out, 'preview.mp4'), fs.constants.COPYFILE_EXCL);
  }
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
