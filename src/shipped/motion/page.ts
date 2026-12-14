import type { Look } from './brand.js';
import { frameCount, isLogoOnly, type Video } from './options.js';
import { SOCIAL_BODY, SOCIAL_LAYOUT, socialStyle } from './social.js';
import { timelines } from './timeline.js';

// A video as one page that is a pure function of time: `window.__seek(seconds)` sets every style from the template's pose and nothing else moves.
// There are no CSS animations or transitions, no requestAnimationFrame and no clock, so the frame at a time is the same on every run. The logos
// use canvas coordinates and the text uses whole pixel offsets. Both avoid CSS transforms: Chrome rasterizes a transformed layer at a scale that depends on timing,
// and two runs then differ in a few pixels. Text is set once, before the first frame, by `window.__ready`: it waits for the fonts, checks that the
// brand's font is the one drawn, and steps the text down in size until it fits its box. A line that slides in does so inside a mask, a box that
// clips it, so it comes from nowhere rather than from the side of the picture.

/** What the page reports once it is laid out: whether each font role is the brand's own, and whether the text fits its box at the smallest size. */
export interface Layout {
  fonts: { display: boolean; body: boolean };
  fits: { title: boolean; subtitle: boolean };
  /** The size the text was set at, in px, and the smallest it may be */
  sizes: { title: number; titleMin: number; subtitle: number; subtitleMin: number };
}

const html = (value: string): string => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** JSON as the text of a script: nothing in it can end the script or open a comment. */
const json = (value: unknown): string => JSON.stringify(value).replace(/</g, '\\u003c');

const SCRIPT = String.raw`
  const T = (__TIMELINES__)();
  const W = cfg.width, H = cfg.height;
  const el = (id) => document.getElementById(id);
  const px = (n) => Math.round(n) + 'px';
  const quoted = (family) => JSON.stringify(family);

  // The first family of a stack that is not a generic one
  const GENERIC = ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', 'ui-rounded', 'emoji', 'math', 'fangsong'];
  const familyOf = (stack) => stack.split(',').map((part) => part.trim().replace(/^["']|["']$/g, '')).find((name) => name && !GENERIC.includes(name.toLowerCase()) && !/[()]/.test(name));
  const widthOf = (family, weight) => {
    const probe = document.createElement('span');
    probe.textContent = 'Hamburgefonstiv 0123 mmmmmmmm';
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:72px;font-weight:' + weight + ';font-family:' + family;
    document.body.appendChild(probe);
    const width = probe.getBoundingClientRect().width;
    probe.remove();
    return width;
  };
  // A family is the brand's own when a face of it loaded, or when it is on this computer: the same text is wider or narrower than in the bare generic
  const hasFont = async (stack, weight) => {
    const family = familyOf(stack);
    if (!family) return false;
    if ((await document.fonts.load(weight + ' 40px ' + quoted(family), 'Aa')).length > 0) return true;
    return ['monospace', 'serif'].some((generic) => widthOf(quoted(family) + ',' + generic, weight) !== widthOf(generic, weight));
  };

  const setFont = (node, role, size) => {
    node.style.fontFamily = role.stack;
    node.style.fontWeight = String(role.weight);
    node.style.letterSpacing = role.letterSpacing;
    node.style.fontSize = px(size);
    node.style.lineHeight = px(size * role.lineHeight);
  };
  /** The largest size from max down to min, in steps of 2 px, at which fits() holds; min when none does, and whether it did */
  const fitSize = (node, role, max, min, fits) => {
    for (let size = max; size >= min; size -= 2) {
      setFont(node, role, size);
      if (fits()) return { size, fits: true };
    }
    setFont(node, role, min);
    return { size: min, fits: false };
  };

  const display = { ...cfg.display, lineHeight: Math.max(cfg.display.lineHeight, 1.1) };
  const body = { ...cfg.body, lineHeight: Math.max(cfg.body.lineHeight, 1.2) };
  let seek = () => {};

  const layoutCard = () => {
    const m = Math.round(W * 0.08);
    const boxWidth = Math.round(W * 0.72);
    const title = el('title'), subtitle = el('subtitle');
    title.style.width = px(boxWidth);
    title.style.textWrap = 'balance';
    const titleMax = Math.round(H * 0.15), titleMin = Math.round(H * 0.05);
    const t = fitSize(title, display, titleMax, titleMin, () => title.offsetHeight <= 2 * parseFloat(title.style.lineHeight) + 1 && title.scrollWidth <= title.clientWidth + 1);
    let s = { size: 0, fits: true }, subMax = Math.round(H * 0.042), subMin = Math.round(H * 0.022);
    const hasSub = Boolean(cfg.subtitle);
    if (hasSub) {
      subtitle.style.width = px(W - 2 * m);
      s = fitSize(subtitle, body, subMax, subMin, () => subtitle.offsetHeight <= parseFloat(subtitle.style.lineHeight) + 1 && subtitle.scrollWidth <= subtitle.clientWidth + 1);
    }
    const ruleH = Math.max(4, Math.round(H * 0.006)), ruleW = Math.round(W * 0.09);
    const gapRule = Math.round(H * 0.05), gapSub = Math.round(H * 0.025);
    const titleMask = title.offsetHeight + Math.round(t.size * 0.12);
    const subMask = hasSub ? subtitle.offsetHeight + Math.round(s.size * 0.12) : 0;
    const total = ruleH + gapRule + titleMask + (hasSub ? gapSub + subMask : 0);
    const top = Math.round((H - total) / 2 + H * 0.04);
    const place = (id, left, topPx, width, height) => Object.assign(el(id).style, { left: px(left), top: px(topPx), width: px(width), height: px(height) });
    place('rule', m, top, 0, ruleH);
    const growth = 0.3;
    place('titleMask', m, top + ruleH + gapRule, boxWidth, titleMask);
    if (hasSub) place('subMask', m, top + ruleH + gapRule + titleMask + gapSub, W - 2 * m, subMask);
    const logoTop = Math.round(H * 0.09), logoBox = { width: Math.round(W * 0.17), height: Math.round(H * 0.085) };
    place('logoBox', m, logoTop, logoBox.width, logoBox.height);
    const drop = Math.round(H * 0.012);
    seek = (seconds) => {
      const pose = T['title-card'](seconds, cfg.length, cfg.motion);
      // While it holds, the rule slowly grows by 30%
      el('rule').style.width = px(ruleW * (1 + growth * pose.drift) * pose.rule);
      title.style.top = px(pose.titleY * titleMask);
      title.style.opacity = String(T.textOpacity(pose.titleY));
      if (hasSub) {
        subtitle.style.top = px(pose.subtitleY * subMask);
        subtitle.style.opacity = String(T.textOpacity(pose.subtitleY));
      }
      el('logoBox').style.opacity = String(pose.logoOpacity);
      el('logoBox').style.top = px(logoTop + pose.logoDrop * drop);
    };
    return { title: t, subtitle: s, subMin, titleMin };
  };

  const layoutThird = () => {
    // A broadcast plate: 9% from the left and 12% from the bottom, inside the title-safe margins, and never wider than 55% of the picture
    const left = Math.round(W * 0.09), bottom = Math.round(H * 0.12);
    const padX = Math.round(H * 0.07), padY = Math.round(H * 0.055), gap = Math.round(H * 0.016);
    const maxText = Math.round(W * 0.55) - 2 * padX;
    const title = el('title'), subtitle = el('subtitle');
    for (const node of [title, subtitle]) Object.assign(node.style, { whiteSpace: 'nowrap', width: 'auto', display: 'inline-block' });
    const titleMin = Math.round(H * 0.03), subMin = Math.round(H * 0.02);
    const t = fitSize(title, display, Math.round(H * 0.085), titleMin, () => title.offsetWidth <= maxText);
    const hasSub = Boolean(cfg.subtitle);
    let s = { size: 0, fits: true };
    if (hasSub) s = fitSize(subtitle, body, Math.round(H * 0.04), subMin, () => subtitle.offsetWidth <= maxText);
    const titleMask = title.offsetHeight + Math.round(t.size * 0.12);
    const subMask = hasSub ? subtitle.offsetHeight + Math.round(s.size * 0.12) : 0;
    const textWidth = Math.max(title.offsetWidth, hasSub ? subtitle.offsetWidth : 0);
    const plateW = textWidth + 2 * padX;
    const plateH = 2 * padY + titleMask + (hasSub ? gap + subMask : 0);
    const plate = el('plate');
    Object.assign(plate.style, { left: px(left), top: px(H - bottom - plateH), height: px(plateH), width: '0px' });
    const place = (id, topPx, width, height) => Object.assign(el(id).style, { left: px(padX), top: px(topPx), width: px(width), height: px(height) });
    place('titleMask', padY, textWidth, titleMask);
    if (hasSub) place('subMask', padY + titleMask + gap, textWidth, subMask);
    seek = (seconds) => {
      const pose = T['lower-third'](seconds, cfg.length, cfg.motion);
      // While it holds, the plate slowly opens a little wider
      plate.style.width = px(plateW * (1 + 0.015 * pose.drift) * pose.plate);
      title.style.top = px(pose.titleY * titleMask);
      title.style.opacity = String(T.textOpacity(pose.titleY));
      if (hasSub) {
        subtitle.style.top = px(pose.subtitleY * subMask);
        subtitle.style.opacity = String(T.textOpacity(pose.subtitleY));
      }
    };
    return { title: t, subtitle: s, subMin, titleMin };
  };

  // Rasterize the small logo region once at double resolution. The output
  // canvas stays at video size, including for large portrait exports.
  const layer = (width, height) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d', { willReadFrequently: true });
  };

  // Sweep coverage, not paint. Overlapping copies of a translucent logo must
  // not turn opaque. Leave only the extra coverage needed behind the face.
  const sideLayer = (source, depth) => {
    const { width, height } = source.canvas;
    const edge = layer(width, height);
    const pixels = source.getImageData(0, 0, width, height);
    const data = pixels.data;
    // Scan bottom-up so samples above this row still have their original alpha.
    for (let y = height - 1; y >= 0; y--) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4 + 3;
        const face = data[at];
        let peak = face;
        const steps = Math.min(depth, y, width - x - 1);
        for (let i = 1; i <= steps && peak < 255; i++)
          peak = Math.max(peak, data[at - i * (width - 1) * 4]);
        data[at] = face === 255 ? 0 : (peak - face) * 255 / (255 - face);
      }
    }
    edge.putImageData(pixels, 0, 0);
    edge.globalCompositeOperation = 'source-in';
    edge.fillStyle = cfg.accent;
    edge.fillRect(0, 0, width, height);
    return edge.canvas;
  };

  const layoutGlint = (logo, ctx) => {
    const scale = Math.min(W * 0.48 / logo.naturalWidth, H * 0.36 / logo.naturalHeight);
    const w = Math.max(1, Math.round(logo.naturalWidth * scale));
    const h = Math.max(1, Math.round(logo.naturalHeight * scale));
    const depth = Math.max(1, Math.round(Math.min(w * 0.06, h * 0.065)));
    const width = 2 * (w + depth), height = 2 * (h + depth);
    const source = layer(width, height);
    source.drawImage(logo, 2 * depth, 0, 2 * w, 2 * h);
    const edge = sideLayer(source, 2 * depth);
    const face = layer(width, height);
    const span = 2 * Math.max(w, h);
    seek = (seconds) => {
      const pose = T['logo-sting'](seconds, cfg.length, cfg.motion);
      ctx.clearRect(0, 0, W, H);
      if (!pose.logoOpacity) return;
      face.globalCompositeOperation = 'copy';
      face.drawImage(source.canvas, 0, 0);
      face.globalCompositeOperation = 'source-atop';
      const mid = 2 * depth + w + (pose.drift - 0.5) * 3 * span;
      const light = face.createLinearGradient(mid - span * 0.16, h - span * 0.04, mid + span * 0.16, h + span * 0.04);
      // Fade to the accent at zero alpha so the sweep never mixes in black.
      light.addColorStop(0, cfg.accent + '00');
      light.addColorStop(0.38, cfg.accent + '99');
      light.addColorStop(0.5, 'white');
      light.addColorStop(0.68, cfg.accent + '55');
      light.addColorStop(1, cfg.accent + '00');
      face.fillStyle = light;
      face.fillRect(0, 0, width, height);
      face.globalCompositeOperation = 'destination-over';
      face.drawImage(edge, 0, 0);
      ctx.globalAlpha = pose.logoOpacity;
      ctx.drawImage(face.canvas, (W - width / 2) / 2, (H - height / 2) / 2 + pose.logoDrop * H * 0.04, width / 2, height / 2);
    };
  };

  const layoutSting = (logo, ctx) => {
    const box = { width: Math.round(W * 0.44), height: Math.round(H * 0.3) };
    const gap = Math.round(H * 0.05);
    const fit = Math.min(box.width / logo.naturalWidth, box.height / logo.naturalHeight);
    const w = logo.naturalWidth * fit, h = logo.naturalHeight * fit;
    const source = layer(Math.ceil(2 * w), Math.ceil(2 * h));
    source.drawImage(logo, 0, 0, source.canvas.width, source.canvas.height);
    const line = { width: Math.round(Math.max(W * 0.1, w * 0.6)), height: Math.max(3, Math.round(H * 0.007)) };
    const top = Math.round((H - (box.height + gap + line.height)) / 2);
    const lift = Math.round(H * 0.03);
    seek = (seconds) => {
      const pose = T['logo-sting'](seconds, cfg.length, cfg.motion);
      ctx.clearRect(0, 0, W, H);
      // Keep fractional dimensions until rasterization. Rounding the width
      // and the origin independently makes the center jump on odd widths.
      const scale = pose.logoScale * (1 + 0.015 * pose.drift);
      const width = w * scale, height = h * scale;
      ctx.globalAlpha = pose.logoOpacity;
      ctx.drawImage(source.canvas, (W - width) / 2, top + (box.height - height) / 2 + pose.logoDrop * lift, width, height);
      ctx.globalAlpha = 1;
      ctx.fillStyle = cfg.ink;
      const drawn = line.width * pose.lineProgress;
      ctx.fillRect((W - drawn) / 2, top + box.height + gap, drawn, line.height);
    };
  };

__SOCIAL__
  window.__seek = (seconds) => seek(seconds);
  window.__ready = (async () => {
    await document.fonts.ready;
    if (cfg.logoOnly) {
      await el('logo').decode();
      const canvas = el('motion');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.imageSmoothingQuality = 'high';
      const layout = cfg.template === 'logo-glint' ? layoutGlint : layoutSting;
      layout(el('logo'), ctx);
      seek(0);
      return { fonts: { display: true, body: true }, fits: { title: true, subtitle: true }, sizes: { title: 0, titleMin: 0, subtitle: 0, subtitleMin: 0 } };
    }
    const fonts = { display: await hasFont(cfg.display.stack, cfg.display.weight), body: await hasFont(cfg.body.stack, cfg.body.weight) };
    // Text is set only now, with the fonts in: what is measured is what is drawn
    if (cfg.template !== 'social-video') el('title').textContent = cfg.title;
    if (cfg.subtitle) el('subtitle').textContent = cfg.subtitle;
    if (cfg.template === 'title-card' || cfg.template === 'social-video') await el('logo').decode();
    const found = cfg.template === 'title-card' ? layoutCard() : cfg.template === 'social-video' ? layoutSocial() : layoutThird();
    await document.fonts.ready;
    seek(0);
    return { fonts, fits: { title: found.title.fits, subtitle: found.subtitle.fits }, sizes: { title: found.title.size, titleMin: found.titleMin, subtitle: found.subtitle.size, subtitleMin: found.subMin } };
  })();
`;

/** The page for `video` drawn from `look`, on a transparent background: the surface is laid under the frames by the encoder, which is how a WebM keeps its alpha. */
export function pageHtml(look: Look, video: Video): string {
  const cfg = {
    template: video.template,
    accent: look.accent,
    ink: look.ink ?? look.accent,
    logoOnly: isLogoOnly(video.template),
    width: video.width,
    height: video.height,
    length: (frameCount(video) - 1) / video.fps,
    motion: look.motion,
    title: look.title ?? '',
    subtitle: look.subtitle ?? '',
    display: look.display,
    body: look.body,
  };
  const ink = look.ink ?? look.accent;
  const logo = look.logo ? `<img id="logo" alt="" src="${html(look.logo)}">` : '';
  const body: Record<Video['template'], string> = {
    'logo-sting': `<div hidden>${logo}</div><canvas id="motion"></canvas>`,
    'logo-glint': `<div hidden>${logo}</div><canvas id="motion"></canvas>`,
    'title-card': `<div id="logoBox">${logo}</div><div id="rule"></div><div id="titleMask" class="mask"><div id="title" class="line display"></div></div><div id="subMask" class="mask"><div id="subtitle" class="line"></div></div>`,
    'social-video': SOCIAL_BODY.replace('__LOGO__', () => html(look.logo ?? '')),
    'lower-third': `<div id="plate"><div id="titleMask" class="mask"><div id="title" class="line display"></div></div><div id="subMask" class="mask"><div id="subtitle" class="line"></div></div></div>`,
  };
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>${html(video.name)}</title>
${isLogoOnly(video.template) ? '' : look.fonts.map((href) => `<link rel="stylesheet" href="${html(href)}">`).join('\n')}
<style>
  html, body { margin: 0; background: transparent; overflow: hidden }
  * { box-sizing: border-box }
  .mask { position: absolute; overflow: hidden }
  .line { position: absolute; left: 0; top: 0; color: ${html(ink)}; margin: 0; padding: 0; font-kerning: normal }
  #motion { display: block }
  #logoBox img { display: block; width: 100%; height: 100%; object-fit: contain }
  #logoBox { position: absolute; opacity: 0 }
  #logoBox img { object-position: left center }
  #rule { position: absolute; background: ${html(look.accent)}; width: 0 }
  #plate { position: absolute; overflow: hidden; background: ${html(look.accent)} }${video.template === 'social-video' ? socialStyle(html(ink)) : ''}
</style></head>
<body>
${body[video.template]}
<script>
  const cfg = ${json(cfg)};
${SCRIPT.replace('__SOCIAL__', () => SOCIAL_LAYOUT).replace('__TIMELINES__', () => timelines.toString())}
</script>
</body></html>
`;
}
