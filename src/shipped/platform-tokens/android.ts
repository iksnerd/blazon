import { hexOf } from './colors.js';
import { dp } from './dimensions.js';
import type { Plan } from './plan.js';

const xml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/'/g, "\\'").replace(/"/g, '&quot;');

const HEADER = '<!-- Written by blazon.platform-tokens from brand.json. Do not edit: build again instead. -->';

const resources = (lines: string[], note?: string): string =>
  ['<?xml version="1.0" encoding="utf-8"?>', HEADER, ...(note ? [`<!-- ${note} -->`] : []), '<resources>', ...lines.map((line) => `    ${line}`), '</resources>', ''].join('\n');

/** Android resources: colors.xml (#RRGGBB, or #AARRGGBB with alpha), values-night/colors.xml for the colors the dark context changes, and dimens.xml in dp */
export function androidFiles(plan: Plan): Map<string, string> {
  const files = new Map<string, string>();
  const hex = (color: Plan['colors'][number]['light']) => `#${hexOf(color, color.alpha !== 255)}`;
  if (plan.colors.length) files.set('android/values/colors.xml', resources(plan.colors.map((c) => `<color name="${c.android}">${hex(c.light)}</color>`)));
  const night = plan.colors.filter((c) => c.dark);
  if (night.length) files.set('android/values-night/colors.xml', resources(night.map((c) => `<color name="${c.android}">${hex(c.dark!)}</color>`)));
  if (plan.dimensions.length)
    files.set(
      'android/values/dimens.xml',
      resources(
        plan.dimensions.map((d) => `<dimen name="${d.android}">${dp(d.dp)}dp</dimen>`),
        'px tokens are dp 1:1; rem tokens are 16 dp to the rem',
      ),
    );
  const typography = typographyLines(plan);
  if (typography.length)
    files.set(
      'android/values/typography.xml',
      resources(
        typography,
        'sizes and line heights are sp, so they follow the font size setting; android:lineHeight and android:textFontWeight need API 28; set android:fontFamily to your @font',
      ),
    );
  if (plan.durations.length)
    files.set(
      'android/values/motion.xml',
      resources(
        plan.durations.map((d) => `<integer name="${d.android}">${Math.round(d.ms)}</integer>`),
        'durations in milliseconds, for android:duration or Animator.setDuration',
      ),
    );
  for (const g of plan.gradients) files.set(`android/drawable/${g.android}.xml`, gradientDrawable(g, hex));
  for (const e of plan.easings) files.set(`android/interpolator/${e.android}.xml`, interpolator(e));
  return files;
}

const NAMESPACE = 'xmlns:android="http://schemas.android.com/apk/res/android"';

/** A linear gradient from the left edge to the right: a DTCG gradient has stops and no angle, so the direction is the one this plugin chooses. Stops as `<item>` need API 24. */
function gradientDrawable(g: Plan['gradients'][number], hex: (color: Plan['colors'][number]['light']) => string): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    HEADER,
    '<!-- left to right (angle 0); a gradient with more than two stops needs API 24 -->',
    `<shape ${NAMESPACE} android:shape="rectangle">`,
    '    <gradient android:type="linear" android:angle="0">',
    ...g.stops.map((s) => `        <item android:offset="${dp(s.position)}" android:color="${hex(s.color)}" />`),
    '    </gradient>',
    '</shape>',
    '',
  ].join('\n');
}

/** An easing curve as a pathInterpolator, which takes the control points as they are */
function interpolator(e: Plan['easings'][number]): string {
  const [x1, y1, x2, y2] = e.points;
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    HEADER,
    `<pathInterpolator ${NAMESPACE}`,
    `    android:controlX1="${dp(x1)}"`,
    `    android:controlY1="${dp(y1)}"`,
    `    android:controlX2="${dp(x2)}"`,
    `    android:controlY2="${dp(y2)}" />`,
    '',
  ].join('\n');
}

/** Strings for the family names, integers for the weights and a style for each text style; an em of letter spacing is the Android unit, a px is divided by the size */
function typographyLines(plan: Plan): string[] {
  const lines: string[] = [];
  for (const f of plan.families) lines.push(`<string name="${f.android}">${xml(f.name)}</string>`);
  for (const w of plan.weights) lines.push(`<integer name="${w.android}">${w.weight}</integer>`);
  for (const t of plan.types) {
    const items = [`<item name="android:textSize">${dp(t.size)}sp</item>`];
    if (t.lineHeight !== undefined) items.push(`<item name="android:lineHeight">${dp(t.lineHeight)}sp</item>`);
    if (t.weight !== undefined) items.push(`<item name="android:textFontWeight">${t.weight}</item>`);
    if (t.spacing) items.push(`<item name="android:letterSpacing">${dp('em' in t.spacing ? t.spacing.em : t.spacing.px / t.size)}</item>`);
    lines.push(`<style name="${t.android}">`, ...items.map((item) => `    ${item}`), '</style>');
  }
  return lines;
}
